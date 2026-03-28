import rateLimit from 'express-rate-limit';
import crypto from 'crypto';
import env from '../config/env.js';

const buildClientKey = (req) => {
  const authHeader = req.headers?.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const cookieToken = req.cookies?.accessToken || '';
  const token = bearerToken || cookieToken;

  if (token) {
    return `token:${crypto.createHash('sha256').update(token).digest('hex').slice(0, 32)}`;
  }

  return `ip:${req.ip}`;
};

/**
 * General API rate limiter
 * Applied to all endpoints
 */
const generalRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_MAX_REQUESTS,
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: buildClientKey,
  skip: (req) => {
    // Skip rate limiting for health checks
    return req.path === '/health';
  },
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      message: 'Too many requests. Please try again shortly.',
      errorCode: 'RATE_LIMITED',
      retryAfter: req.rateLimit?.resetTime,
      timestamp: new Date().toISOString(),
    });
  },
});

const readRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: Math.max(env.RATE_LIMIT_MAX_REQUESTS * 10, 600),
  message: 'Too many read requests, please try again shortly.',
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: buildClientKey,
  skip: (req) => req.path === '/health',
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      message: 'Too many read requests. Please retry in a moment.',
      errorCode: 'READ_RATE_LIMITED',
      retryAfter: req.rateLimit?.resetTime,
      timestamp: new Date().toISOString(),
    });
  },
});

/**
 * OTP-specific rate limiter
 * Stricter limits for OTP endpoints
 */
const otpRateLimiter = rateLimit({
  windowMs: env.OTP_RATE_LIMIT_WINDOW_MS,
  max: env.OTP_RATE_LIMIT_MAX_REQUESTS,
  message: 'Too many OTP requests. Please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    // Key by email or mobile
    return req.body?.email || req.body?.mobile || req.ip;
  },
  // Custom handler
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      message: 'Too many OTP requests. Please try again later.',
      errorCode: 'OTP_RATE_LIMITED',
      retryAfter: req.rateLimit.resetTime,
      timestamp: new Date().toISOString(),
    });
  },
});

export { generalRateLimiter, readRateLimiter, otpRateLimiter };
