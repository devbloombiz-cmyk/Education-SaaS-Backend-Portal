import express from 'express';
import {
  requestOTP,
  verifyOTP,
  refreshAccessToken,
  logout,
  getUserProfile,
} from './auth.controller.js';
import { validateRequest } from '../../middlewares/validate.middleware.js';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { otpRateLimiter } from '../../middlewares/rateLimit.middleware.js';
import {
  requestOTPSchema,
  verifyOTPSchema,
  refreshTokenSchema,
} from './auth.validation.js';

const router = express.Router();

/**
 * POST /auth/request-otp
 * Request OTP for authentication
 * Public endpoint
 */
router.post(
  '/request-otp',
  otpRateLimiter,
  validateRequest(requestOTPSchema, 'body'),
  requestOTP
);

/**
 * POST /auth/verify-otp
 * Verify OTP and get tokens
 * Public endpoint
 */
router.post(
  '/verify-otp',
  otpRateLimiter,
  validateRequest(verifyOTPSchema, 'body'),
  verifyOTP
);

/**
 * POST /auth/refresh-token
 * Refresh access token using refresh token
 * Public endpoint
 */
router.post(
  '/refresh-token',
  validateRequest(refreshTokenSchema, 'body'),
  refreshAccessToken
);

/**
 * POST /auth/logout
 * Logout and invalidate tokens when possible
 * Public-safe endpoint (works even with expired access token)
 */
router.post('/logout', logout);

/**
 * GET /auth/profile
 * Get authenticated user profile
 * Protected endpoint
 */
router.get('/profile', authMiddleware, getUserProfile);

export default router;
