const { rateLimit } = require('express-rate-limit');

const skipInTest = () => process.env.NODE_ENV === 'test';

// Strict brute-force protection for public auth endpoints
const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again in 15 minutes.',
  },
});

// General API protection against abuse
const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  message: {
    success: false,
    message: 'Rate limit exceeded. Please slow down and try again shortly.',
  },
});

// Dedicated rate limiter for AI Copilot chat endpoint
const aiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  message: {
    success: false,
    message: 'AI Copilot rate limit reached. Please wait a few minutes and try again.',
  },
});

module.exports = { authRateLimiter, apiRateLimiter, aiRateLimiter };
