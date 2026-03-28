import { sendError } from '../utils/response.js';
import logger from '../utils/logger.js';

/**
 * Middleware factory: authorize by permission
 * @param {string} requiredPermission
 */
const authorize = (requiredPermission) => {
  return (req, res, next) => {
    try {
      const user = req.user;

      if (!user) {
        return sendError(res, 401, 'Authentication required', 'NO_AUTH');
      }

      const role = user.role;

      // Students or users without a role have no admin permissions
      const permissions = (role && role.permissions) || [];

      if (!permissions.includes(requiredPermission)) {
        logger.warn(`User ${user.userId} missing permission ${requiredPermission}`);
        return sendError(res, 403, 'You do not have permission to access this resource', 'FORBIDDEN');
      }

      next();
    } catch (error) {
      logger.error('Authorize middleware error:', error);
      sendError(res, 500, 'Internal server error', 'INTERNAL_ERROR');
    }
  };
};

export { authorize };
