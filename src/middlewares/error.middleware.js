import env from '../config/env.js';
import logger from '../utils/logger.js';

/**
 * Middleware: Global error handler
 * Should be last middleware in app
 */
const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  const isDevelopment = env.isDev;

  logger.error('Error handler:', {
    message: err.message,
    statusCode,
    stack: isDevelopment ? err.stack : undefined,
    url: req.url,
    method: req.method,
  });

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const messages = Object.keys(err.errors).map((key) => ({
      field: key,
      message: err.errors[key].message,
    }));

    return res.status(400).json({
      success: false,
      message: 'Validation error',
      errorCode: 'VALIDATION_ERROR',
      details: messages,
      timestamp: new Date().toISOString(),
    });
  }

  // Mongoose duplicate key error
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern)[0];
    return res.status(409).json({
      success: false,
      message: `${field} already exists`,
      errorCode: 'DUPLICATE_ENTRY',
      field,
      timestamp: new Date().toISOString(),
    });
  }

  // Mongoose cast error
  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: 'Invalid ID format',
      errorCode: 'INVALID_ID',
      timestamp: new Date().toISOString(),
    });
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({
      success: false,
      message: 'Invalid token',
      errorCode: 'INVALID_TOKEN',
      timestamp: new Date().toISOString(),
    });
  }

  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({
      success: false,
      message: 'Token has expired',
      errorCode: 'TOKEN_EXPIRED',
      timestamp: new Date().toISOString(),
    });
  }

  // Multer upload errors
  if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        success: false,
        message: 'Uploaded file is too large',
        errorCode: 'UPLOAD_FILE_TOO_LARGE',
        timestamp: new Date().toISOString(),
      });
    }

    return res.status(400).json({
      success: false,
      message: err.message || 'Invalid upload request',
      errorCode: 'UPLOAD_ERROR',
      timestamp: new Date().toISOString(),
    });
  }

  // Default error response
  res.status(statusCode).json({
    success: false,
    message: isDevelopment ? err.message : 'Internal server error',
    errorCode: err.errorCode || 'INTERNAL_ERROR',
    ...(isDevelopment && { stack: err.stack }),
    timestamp: new Date().toISOString(),
  });
};

/**
 * Middleware: Catch 404 and forward to error handler
 */
const notFoundHandler = (req, res) => {
  logger.warn(`Route not found: ${req.method} ${req.url}`);

  res.status(404).json({
    success: false,
    message: 'Route not found',
    errorCode: 'ROUTE_NOT_FOUND',
    timestamp: new Date().toISOString(),
  });
};

export { errorHandler, notFoundHandler };
