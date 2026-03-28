import { sendError } from '../utils/response.js';
import logger from '../utils/logger.js';

/**
 * Middleware: Validate request using Joi schema
 * @param {object} schema - Joi schema for validation
 * @param {string} source - Source of data ('body', 'params', 'query')
 */
const validateRequest = (schema, source = 'body') => {
  return (req, res, next) => {
    try {
      const dataToValidate = req[source];

      const { error, value } = schema.validate(dataToValidate, {
        abortEarly: false, // Collect all errors
        stripUnknown: true, // Remove unknown properties
        convert: true, // Attempt to convert types
      });

      if (error) {
        const messages = error.details.map((detail) => ({
          field: detail.path.join('.'),
          message: detail.message,
        }));

        logger.warn('Validation error:', { source, messages });

        return sendError(
          res,
          400,
          'Validation failed',
          'VALIDATION_ERROR',
          messages
        );
      }

      // Replace request data with validated data
      req[source] = value;

      next();
    } catch (err) {
      logger.error('Validation middleware error:', err);
      sendError(res, 500, 'Internal server error', 'INTERNAL_ERROR');
    }
  };
};

export { validateRequest };
