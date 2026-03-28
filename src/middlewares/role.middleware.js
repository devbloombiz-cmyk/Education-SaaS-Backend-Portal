import { sendError } from '../utils/response.js';
import logger from '../utils/logger.js';

/**
 * Middleware: Role-based access control
 * @param {string|string[]} allowedRoles - Role(s) allowed to access
 */
const roleMiddleware = (allowedRoles) => {
  return (req, res, next) => {
    try {
      const userRole = req.user?.role;

      if (!userRole) {
        return sendError(
          res,
          401,
          'User role not found. Please authenticate',
          'NO_ROLE'
        );
      }

      const rolesArray = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];

      // Normalize user's role name and permissions
      const userRoleName = typeof userRole === 'string' ? userRole : userRole?.name;
      const userPermissions = Array.isArray(userRole?.permissions) ? userRole.permissions : [];

      // Check if any allowed role matches the user's role name
      const roleMatch = rolesArray.some((r) => {
        if (typeof r !== 'string') return false;
        const normR = r.toUpperCase();
        const normUser = (userRoleName || '').toUpperCase();
        return normR === normUser || normUser.includes(normR) || normR.includes(normUser);
      });

      // Check if any allowed role string is actually a permission present on the role
      const permissionMatch = rolesArray.some((r) => {
        if (typeof r !== 'string') return false;
        return userPermissions.includes(r);
      });

      if (!roleMatch && !permissionMatch) {
        logger.warn(`Unauthorized access attempt by user ${req.user.userId} with role ${userRoleName}`);
        return sendError(
          res,
          403,
          'You do not have permission to access this resource',
          'FORBIDDEN'
        );
      }

      next();
    } catch (error) {
      logger.error('Role middleware error:', error);
      sendError(res, 500, 'Internal server error', 'INTERNAL_ERROR');
    }
  };
};

export { roleMiddleware };
