import AdminActionLog from '../modules/audit/adminActionLog.model.js';
import logger from '../utils/logger.js';

/**
 * Middleware factory to automatically log admin actions.
 * Usage: audit('CREATE_ADMIN', 'User')
 */
const audit = (action, resource) => {
  return async (req, res, next) => {
    // Capture relevant request data
    const adminId = req.user?.userId || null;
    const ip = req.ip || req.headers['x-forwarded-for'] || req.connection?.remoteAddress || null;
    const payload = {
      adminId,
      action,
      resource,
      ipAddress: ip,
      metadata: {
        path: req.originalUrl,
        method: req.method,
        body: req.body && Object.keys(req.body).length ? req.body : undefined,
        params: req.params,
        query: req.query,
      },
    };

    // After response finishes, if successful, write the log
    res.on('finish', async () => {
      try {
        // Only log successful admin actions (2xx or 3xx)
        if (res.statusCode >= 200 && res.statusCode < 400 && adminId) {
          await AdminActionLog.create({
            ...payload,
            timestamp: new Date(),
          });
        }
      } catch (err) {
        logger.error('Failed to write admin action log', err);
      }
    });

    next();
  };
};

export { audit };
