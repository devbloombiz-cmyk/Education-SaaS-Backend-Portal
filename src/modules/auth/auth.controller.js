import { sendSuccess, sendError } from '../../utils/response.js';
import {
  requestOTP as requestOTPService,
  verifyOTP as verifyOTPService,
  refreshAccessToken as refreshAccessTokenService,
  logout as logoutService,
  logoutByRefreshToken as logoutByRefreshTokenService,
  getUserProfile as getUserProfileService,
} from './auth.service.js';
import logger from '../../utils/logger.js';
import env from '../../config/env.js';

const authCookieSameSite = env.isProd ? 'none' : 'lax';

/**
 * Controller: Request OTP
 */
const requestOTP = async (req, res) => {
  try {
    const { email, mobile, otpType } = req.body;

    const result = await requestOTPService(
      { email, mobile, otpType },
      { adminOnly: false }
    );
    
    sendSuccess(res, result, 200, 'OTP sent successfully');
  } catch (error) {
    logger.error('Error in requestOTP controller:', error);

    if (error.message.includes('Too many OTP attempts')) {
      sendError(res, 429, error.message, 'OTP_RATE_LIMITED');
    } else if (error.message.includes('email')) {
      sendError(res, 400, error.message, 'EMAIL_VALIDATION_ERROR');
    } else if (error.message.includes('validation')) {
      sendError(res, 400, error.message, 'VALIDATION_ERROR');
    } else {
      sendError(res, 500, 'Failed to request OTP', 'REQUEST_OTP_ERROR');
    }
  }
};

/**
 * Controller: Verify OTP
 */
const verifyOTP = async (req, res) => {
  try {
    const { mobile, otp } = req.body;

    const result = await verifyOTPService(
      { mobile },
      otp,
      { adminOnly: false }
    );

    // Set HTTP-only cookies for tokens
    const accessTokenMaxAge = result.accessTokenExpiresInMs || 15 * 60 * 1000;
    const refreshTokenMaxAge = 7 * 24 * 60 * 60 * 1000;

    res.cookie('accessToken', result.accessToken, {
      httpOnly: true,
      secure: env.isProd, // HTTPS only in production
      sameSite: authCookieSameSite,
      maxAge: accessTokenMaxAge,
    });

    res.cookie('refreshToken', result.refreshToken, {
      httpOnly: true,
      secure: env.isProd,
      sameSite: authCookieSameSite,
      maxAge: refreshTokenMaxAge,
    });

    sendSuccess(res, result, 200, 'OTP verified successfully');
  } catch (error) {
    logger.error('Error in verifyOTP controller:', error);

    if (error.message.includes('expired')) {
      sendError(res, 400, error.message, 'OTP_EXPIRED');
    } else if (error.message.includes('request OTP first') || error.message.includes('No active OTP')) {
      sendError(res, 400, error.message, 'OTP_NOT_REQUESTED');
    } else if (error.message.includes('Invalid OTP')) {
      sendError(res, 400, error.message, 'INVALID_OTP');
    } else if (error.message.includes('Too many')) {
      sendError(res, 429, error.message, 'OTP_RATE_LIMITED');
    } else if (error.message.includes('not found')) {
      sendError(res, 404, error.message, 'USER_NOT_FOUND');
    } else {
      sendError(res, 500, 'Failed to verify OTP', 'VERIFY_OTP_ERROR');
    }
  }
};

const requestAdminOTP = async (req, res) => {
  try {
    const { mobile } = req.body;

    const result = await requestOTPService(
      { mobile, otpType: 'mobile' },
      { adminOnly: true }
    );

    sendSuccess(res, result, 200, 'OTP sent successfully');
  } catch (error) {
    logger.error('Error in requestAdminOTP controller:', error);

    if (error.message.includes('Too many OTP attempts')) {
      sendError(res, 429, error.message, 'OTP_RATE_LIMITED');
    } else if (error.message.includes('Student users cannot login')) {
      sendError(res, 403, error.message, 'ADMIN_ACCESS_ONLY');
    } else if (error.message.includes('Admin user not found') || error.message.includes('inactive')) {
      sendError(res, 404, error.message, 'ADMIN_NOT_FOUND');
    } else {
      sendError(res, 500, 'Failed to request OTP', 'REQUEST_OTP_ERROR');
    }
  }
};

const verifyAdminOTP = async (req, res) => {
  try {
    const { mobile, otp } = req.body;

    const result = await verifyOTPService(
      { mobile },
      otp,
      { adminOnly: true }
    );

    const accessTokenMaxAge = result.accessTokenExpiresInMs || 15 * 60 * 1000;
    const refreshTokenMaxAge = 7 * 24 * 60 * 60 * 1000;

    res.cookie('accessToken', result.accessToken, {
      httpOnly: true,
      secure: env.isProd,
      sameSite: authCookieSameSite,
      maxAge: accessTokenMaxAge,
    });

    res.cookie('refreshToken', result.refreshToken, {
      httpOnly: true,
      secure: env.isProd,
      sameSite: authCookieSameSite,
      maxAge: refreshTokenMaxAge,
    });

    sendSuccess(res, result, 200, 'OTP verified successfully');
  } catch (error) {
    logger.error('Error in verifyAdminOTP controller:', error);

    if (error.message.includes('expired')) {
      sendError(res, 400, error.message, 'OTP_EXPIRED');
    } else if (error.message.includes('request OTP first') || error.message.includes('No active OTP')) {
      sendError(res, 400, error.message, 'OTP_NOT_REQUESTED');
    } else if (error.message.includes('Invalid OTP')) {
      sendError(res, 400, error.message, 'INVALID_OTP');
    } else if (error.message.includes('Too many')) {
      sendError(res, 429, error.message, 'OTP_RATE_LIMITED');
    } else if (error.message.includes('Student users cannot login')) {
      sendError(res, 403, error.message, 'ADMIN_ACCESS_ONLY');
    } else if (error.message.includes('not found') || error.message.includes('inactive')) {
      sendError(res, 404, error.message, 'ADMIN_NOT_FOUND');
    } else {
      sendError(res, 500, 'Failed to verify OTP', 'VERIFY_OTP_ERROR');
    }
  }
};

/**
 * Controller: Refresh Access Token
 */
const refreshAccessToken = async (req, res) => {
  try {
    const refreshToken = req.cookies?.refreshToken || req.body?.refreshToken;

    if (!refreshToken) {
      return sendError(res, 400, 'Refresh token is required', 'REFRESH_TOKEN_REQUIRED');
    }

    const result = await refreshAccessTokenService(refreshToken);

    const accessTokenMaxAge = result.accessTokenExpiresInMs || 15 * 60 * 1000;
    
    res.cookie('accessToken', result.accessToken, {
      httpOnly: true,
      secure: env.isProd,
      sameSite: authCookieSameSite,
      maxAge: accessTokenMaxAge,
    });

    sendSuccess(res, result, 200, 'Access token refreshed');
  } catch (error) {
    logger.error('Error in refreshAccessToken controller:', error);

    if (error.message.includes('expired')) {
      sendError(res, 401, 'Refresh token has expired', 'REFRESH_TOKEN_EXPIRED');
    } else if (error.message.includes('Invalid')) {
      sendError(res, 401, 'Invalid refresh token', 'INVALID_REFRESH_TOKEN');
    } else if (error.message.includes('not found')) {
      sendError(res, 404, 'User not found', 'USER_NOT_FOUND');
    } else {
      sendError(res, 500, 'Failed to refresh token', 'REFRESH_TOKEN_ERROR');
    }
  }
};

/**
 * Controller: Logout
 */
const logout = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const refreshToken = req.cookies?.refreshToken || req.body?.refreshToken;

    if (userId) {
      await logoutService(userId);
    } else if (refreshToken) {
      await logoutByRefreshTokenService(refreshToken);
    }

    // Clear cookies
    const cookieOptions = {
      httpOnly: true,
      secure: env.isProd,
      sameSite: authCookieSameSite,
      path: '/',
    };

    res.clearCookie('accessToken', cookieOptions);
    res.clearCookie('refreshToken', cookieOptions);

    sendSuccess(res, {}, 200, 'Logged out successfully');
  } catch (error) {
    logger.error('Error in logout controller:', error);

    const cookieOptions = {
      httpOnly: true,
      secure: env.isProd,
      sameSite: authCookieSameSite,
      path: '/',
    };

    res.clearCookie('accessToken', cookieOptions);
    res.clearCookie('refreshToken', cookieOptions);

    sendSuccess(res, {}, 200, 'Logged out successfully');
  }
};

/**
 * Controller: Get User Profile
 */
const getUserProfile = async (req, res) => {
  try {
    const userId = req.user.userId;

    const user = await getUserProfileService(userId);

    sendSuccess(res, user, 200, 'Profile retrieved successfully');
  } catch (error) {
    logger.error('Error in getUserProfile controller:', error);

    if (error.message.includes('not found')) {
      sendError(res, 404, 'User not found', 'USER_NOT_FOUND');
    } else {
      sendError(res, 500, 'Failed to retrieve profile', 'PROFILE_ERROR');
    }
  }
};

export {
  requestOTP,
  verifyOTP,
  requestAdminOTP,
  verifyAdminOTP,
  refreshAccessToken,
  logout,
  getUserProfile,
};
