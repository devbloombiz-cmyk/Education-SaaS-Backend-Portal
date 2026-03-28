const sendSuccess = (res, data, statusCode = 200, message = 'Success') => {
  res.status(statusCode).json({
    success: true,
    message,
    data,
    timestamp: new Date().toISOString(),
  });
};

const sendError = (
  res,
  statusCode = 500,
  message = 'Internal Server Error',
  errorCode = null,
  details = null
) => {
  const payload = {
    success: false,
    message,
    errorCode,
    timestamp: new Date().toISOString(),
  };

  if (details) {
    payload.details = details;
  }

  res.status(statusCode).json(payload);
};

export { sendSuccess, sendError };
