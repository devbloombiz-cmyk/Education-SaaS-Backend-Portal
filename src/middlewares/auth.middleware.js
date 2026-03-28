import { verifyAccessToken } from '../config/jwt.js';
import { sendError } from '../utils/response.js';
import logger from '../utils/logger.js';
import User from '../modules/user/user.schema.js';

/**
 * Middleware: Verify JWT and attach user to request
 */
const authMiddleware = async (req, res, next) => {
  try {
    // Get token from cookies or Authorization header
    const token =
      req.cookies?.accessToken ||
      req.headers?.authorization?.replace('Bearer ', '');

    if (!token) {
      return sendError(
        res,
        401,
        'Access token is required. Please login',
        'NO_TOKEN'
      );
    }

    // Verify token
    const decoded = verifyAccessToken(token);

    // Attach full user to request (populate role permissions)
    const user = await User.findById(decoded.userId).populate('role');

    if (!user || !user.isActive) {
      return sendError(res, 401, 'User not found or inactive', 'USER_INACTIVE');
    }

    if ((decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
      return sendError(
        res,
        401,
        'Session expired due to a newer login. Please login again.',
        'SESSION_INVALIDATED'
      );
    }

    req.user = {
      userId: user._id,
      name: user.name,
      email: user.email,
      role: user.role, // populated Role document (may be null for students)
    };

    next();
  } catch (error) {
    logger.error('Auth middleware error:', error.message);

    if (error.message.includes('expired')) {
      return sendError(
        res,
        401,
        'Access token has expired. Please refresh',
        'TOKEN_EXPIRED'
      );
    }

    if (error.message.includes('Invalid')) {
      return sendError(res, 401, 'Invalid access token', 'INVALID_TOKEN');
    }

    sendError(res, 401, 'Unauthorized', 'UNAUTHORIZED');
  }
};

export { authMiddleware };
