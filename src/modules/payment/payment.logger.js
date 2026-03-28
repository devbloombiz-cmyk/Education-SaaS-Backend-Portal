import winston from 'winston';
import env from '../../config/env.js';

const paymentOnlyFilter = winston.format((info) => {
  if (info?.channel === 'payment') {
    return info;
  }
  return false;
});

const paymentLogger = winston.createLogger({
  level: env.LOG_LEVEL,
  format: winston.format.combine(
    paymentOnlyFilter(),
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({
      filename: 'logs/payment.log',
      level: 'info',
    }),
  ],
});

if (env.isDev) {
  paymentLogger.add(
    new winston.transports.Console({
      format: winston.format.combine(
        paymentOnlyFilter(),
        winston.format.colorize(),
        winston.format.printf(
          ({ timestamp, level, message, ...meta }) =>
            `${timestamp} [${level}] [payment]: ${message} ${
              Object.keys(meta).length ? JSON.stringify(meta) : ''
            }`
        )
      ),
    })
  );
}

export default paymentLogger;
