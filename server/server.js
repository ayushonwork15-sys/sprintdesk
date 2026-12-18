const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

const app = require('./app');
const { connectDB, disconnectDB } = require('./config/database');

const PORT = Number(process.env.PORT) || 5001;
const HOST = '0.0.0.0';

const startServer = async () => {
  try {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.trim().length < 16) {
      throw new Error('JWT_SECRET must be configured in server/.env (at least 16 characters).');
    }

    // Wait for MongoDB connection before accepting HTTP requests
    await connectDB();

    const server = app.listen(PORT, HOST, () => {
      console.log(
        `SprintDesk API listening on http://${HOST}:${PORT} (${process.env.NODE_ENV || 'development'})`
      );
    });

    const shutdown = async (signal) => {
      console.log(`\nReceived ${signal}. Shutting down gracefully...`);
      server.close(async () => {
        await disconnectDB();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error(`Failed to start SprintDesk server: ${err.message}`);
    process.exit(1);
  }
};

startServer();
