const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const mongoose = require('mongoose');

const authRoutes = require('./routes/authRoutes');
const projectRoutes = require('./routes/projectRoutes');
const taskRoutes = require('./routes/taskRoutes');
const bugRoutes = require('./routes/bugRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const teamRoutes = require('./routes/teamRoutes');
const activityRoutes = require('./routes/activityRoutes');
const commentRoutes = require('./routes/commentRoutes');
const aiRoutes = require('./routes/aiRoutes');
const { apiRateLimiter } = require('./middleware/rateLimitMiddleware');
const notFoundMiddleware = require('./middleware/notFoundMiddleware');
const errorMiddleware = require('./middleware/errorMiddleware');
const AppError = require('./utils/AppError');

const app = express();

// Trust the first reverse proxy (required on Render for accurate client IPs and rate limiting)
app.set('trust proxy', 1);

// Security headers
app.use(helmet());

// CORS configuration for allowed origins (comma-separated in CLIENT_URL)
const normalizeOrigin = (value) => value.trim().replace(/\/+$/, '');

const getAllowedOrigins = () => {
  const configured = process.env.CLIENT_URL;
  const fallback = process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5173';
  return (configured || fallback)
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);
};

app.use(
  cors({
    origin(origin, callback) {
      // Allow requests with no origin (e.g., Render health checks, curl, supertest)
      if (!origin) {
        return callback(null, true);
      }
      const allowedOrigins = getAllowedOrigins();
      if (allowedOrigins.includes(normalizeOrigin(origin))) {
        return callback(null, true);
      }
      return callback(new AppError(`Origin ${origin} is not allowed by CORS policy.`, 403));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Request logging (disabled in tests to keep output clean)
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
}

// Body parsers with safe size limits
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));

// Health check endpoint
app.get('/api/health', (_req, res) => {
  const dbStates = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  const dbState = dbStates[mongoose.connection.readyState] || 'unknown';

  res.status(200).json({
    success: true,
    message: 'SprintDesk API is running',
    data: {
      service: 'sprintdesk-api',
      status: 'ok',
      database: dbState,
      timestamp: new Date().toISOString(),
    },
  });
});

// Mount REST API routes (with general rate limiting)
app.use('/api', apiRateLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/bugs', bugRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/team', teamRoutes);
app.use('/api/activity', activityRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/ai', aiRoutes);

// 404 & Centralized Error Handlers
app.use(notFoundMiddleware);
app.use(errorMiddleware);

module.exports = app;
