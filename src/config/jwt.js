import jwt from 'jsonwebtoken';
import env from './env.js';
import logger from '../utils/logger.js';

const normalizeExpiresIn = (value, fallback) => {
  const raw = value == null ? '' : String(value).trim();
  const cleaned = raw.replace(/^['\"]|['\"]$/g, '').replace(/\s+/g, '');

  if (!cleaned) {
    return fallback;
  }

  if (/^\d+$/.test(cleaned)) {
    return Number(cleaned);
  }

  const msStyle = /^\d+(ms|s|m|h|d|w|y)$/i;
  if (msStyle.test(cleaned)) {
    return cleaned;
  }

  logger.warn(`Invalid JWT expiresIn value "${raw}". Falling back to "${fallback}"`);
  return fallback;
};

const generateAccessToken = (
  userId,
  role,
  expiresInOverride = null,
  tokenVersion = 0
) => {
  try {
    const expiresIn = normalizeExpiresIn(
      expiresInOverride || env.JWT_ACCESS_EXPIRY,
      '15m'
    );
    const options = { expiresIn };
    const token = jwt.sign(
      { userId, role, tokenVersion },
      env.JWT_ACCESS_SECRET,
      options
    );
    return token;
  } catch (error) {
    logger.error('Error generating access token:', error);
    throw error;
  }
};

const generateRefreshToken = (userId, tokenVersion = 0) => {
  try {
    const expiresIn = normalizeExpiresIn(env.JWT_REFRESH_EXPIRY, '7d');
    const options = { expiresIn };
    const token = jwt.sign(
      { userId, tokenVersion },
      env.JWT_REFRESH_SECRET,
      options
    );
    return token;
  } catch (error) {
    logger.error('Error generating refresh token:', error);
    throw error;
  }
};

const verifyAccessToken = (token) => {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
    return decoded;
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new Error('Access token has expired');
    }
    if (error.name === 'JsonWebTokenError') {
      throw new Error('Invalid access token');
    }
    throw error;
  }
};

const verifyRefreshToken = (token) => {
  try {
    const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET);
    return decoded;
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new Error('Refresh token has expired');
    }
    if (error.name === 'JsonWebTokenError') {
      throw new Error('Invalid refresh token');
    }
    throw error;
  }
};

export {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
};
