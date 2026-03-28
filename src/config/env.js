import dotenv from 'dotenv';

dotenv.config();

const env = {
  // Environment
  NODE_ENV: process.env.NODE_ENV || 'development',
  isDev: process.env.NODE_ENV === 'development',
  isProd: process.env.NODE_ENV === 'production',
  DEMO_MODE: process.env.DEMO_MODE === 'true',

  // Server
  PORT: parseInt(process.env.PORT, 10) || 5000,
  BASE_URL: process.env.BASE_URL || 'http://localhost:5000',
  FRONTEND_BASE_URL: process.env.FRONTEND_BASE_URL || 'http://localhost:5173',

  // Database
  MONGODB_URI: process.env.MONGODB_URI,
  MONGODB_TEST_URI: process.env.MONGODB_TEST_URI,

  // JWT
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET,
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET,
  JWT_ACCESS_EXPIRY: process.env.JWT_ACCESS_EXPIRY || '15m',
  JWT_ADMIN_ACCESS_EXPIRY: process.env.JWT_ADMIN_ACCESS_EXPIRY || '8h',
  JWT_REFRESH_EXPIRY: process.env.JWT_REFRESH_EXPIRY || '7d',

  // OTP
  OTP_EXPIRY_MINUTES: parseInt(process.env.OTP_EXPIRY_MINUTES, 10) || 5,
  OTP_MAX_ATTEMPTS: parseInt(process.env.OTP_MAX_ATTEMPTS, 10) || 3,
  OTP_LENGTH: parseInt(process.env.OTP_LENGTH, 10) || 6,
  BONVOICE_API_KEY: process.env.BONVOICE_API_KEY,
  BONVOICE_URL:
    process.env.BONVOICE_URL ||
    'https://api.msg.bonvoice.com/v3/1004824836051980/messages',
  BONVOICE_TIMEOUT_MS: parseInt(process.env.BONVOICE_TIMEOUT_MS, 10) || 10000,
  BONVOICE_STRICT_MODE:
    (
      process.env.BONVOICE_STRICT_MODE ||
      (process.env.NODE_ENV === 'production' ? 'true' : 'false')
    ) === 'true',
  BONVOICE_INCLUDE_URL_BUTTON: process.env.BONVOICE_INCLUDE_URL_BUTTON || 'true',
  BONVOICE_URL_BUTTON_PAYLOAD: process.env.BONVOICE_URL_BUTTON_PAYLOAD || '',

  // Admin OTP
  ADMIN_OTP_SECRET: process.env.ADMIN_OTP_SECRET,

  // Razorpay
  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID,
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET,

  // HDFC SmartGateway
  HDFC_API_KEY: process.env.HDFC_API_KEY,
  HDFC_MERCHANT_ID: process.env.HDFC_MERCHANT_ID,
  HDFC_CLIENT_ID: process.env.HDFC_CLIENT_ID,
  HDFC_BASE_URL: process.env.HDFC_BASE_URL,
  HDFC_RESPONSE_KEY: process.env.HDFC_RESPONSE_KEY,
  HDFC_RESELLER_ID: process.env.HDFC_RESELLER_ID || 'hdfc_reseller',
  PAYMENT_RETURN_URL:
    process.env.PAYMENT_RETURN_URL ||
    `${process.env.BASE_URL || 'http://localhost:5000'}/api/payment/verify`,
  PAYMENT_SUCCESS_REDIRECT_URL:
    process.env.PAYMENT_SUCCESS_REDIRECT_URL ||
    `${process.env.FRONTEND_BASE_URL || 'http://localhost:5173'}/payment-success`,
  PAYMENT_FAILED_REDIRECT_URL:
    process.env.PAYMENT_FAILED_REDIRECT_URL ||
    `${process.env.FRONTEND_BASE_URL || 'http://localhost:5173'}/payment-failed`,
  PAYMENT_RESULT_REDIRECT_URL:
    process.env.PAYMENT_RESULT_REDIRECT_URL ||
    process.env.PAYMENT_SUCCESS_REDIRECT_URL ||
    `${process.env.FRONTEND_BASE_URL || 'http://localhost:5173'}/payment-result`,
  RESUME_PAYMENT_RETURN_URL:
    process.env.RESUME_PAYMENT_RETURN_URL ||
    `${process.env.BASE_URL || 'http://localhost:5000'}/api/resume-builder/payment/verify`,
  RESUME_PAYMENT_RESULT_REDIRECT_URL:
    process.env.RESUME_PAYMENT_RESULT_REDIRECT_URL ||
    `${process.env.FRONTEND_BASE_URL || 'http://localhost:5173'}/resume-payment-result`,

  // Vimeo Playback Token
  VIMEO_PLAYBACK_TOKEN_SECRET:
    process.env.VIMEO_PLAYBACK_TOKEN_SECRET || process.env.JWT_ACCESS_SECRET,
  VIMEO_PLAYBACK_TOKEN_EXPIRY:
    process.env.VIMEO_PLAYBACK_TOKEN_EXPIRY || '10m',

  // Certificate Service
  CERTIFICATE_SERVICE_URL: process.env.CERTIFICATE_SERVICE_URL,
  CERTIFICATE_API_KEY: process.env.CERTIFICATE_API_KEY,

  // PDF generation
  CHROME_PATH: process.env.CHROME_PATH,

  // Email
// Email
SMTP_HOST: process.env.SMTP_HOST,
SMTP_PORT: parseInt(process.env.SMTP_PORT, 10) || 587,
SMTP_USER: process.env.SMTP_USER,
SMTP_PASS: process.env.SMTP_PASS,
FROM_EMAIL: process.env.FROM_EMAIL,

  // Redis
  REDIS_URL: process.env.REDIS_URL || 'redis://localhost:6379',
  REDIS_ENABLED: process.env.REDIS_ENABLED === 'true',

  // Logging
  LOG_LEVEL: process.env.LOG_LEVEL || 'info',
  LOG_FORMAT: process.env.LOG_FORMAT || 'combined',

  // CORS
  CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:3000',

  // Rate Limiting
  RATE_LIMIT_WINDOW_MS: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 900000,
  RATE_LIMIT_MAX_REQUESTS: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS, 10) || 100,
  OTP_RATE_LIMIT_WINDOW_MS: parseInt(process.env.OTP_RATE_LIMIT_WINDOW_MS, 10) || 300000,
  OTP_RATE_LIMIT_MAX_REQUESTS: parseInt(process.env.OTP_RATE_LIMIT_MAX_REQUESTS, 10) || 5,

  // Upload limits
  VIDEO_UPLOAD_MAX_MB: parseInt(process.env.VIDEO_UPLOAD_MAX_MB, 10) || 1024,
};

// Validate critical environment variables
const requiredEnvVars = ['MONGODB_URI', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'];

if (!env.DEMO_MODE) {
  requiredEnvVars.push(
    'HDFC_API_KEY',
    'HDFC_MERCHANT_ID',
    'HDFC_CLIENT_ID',
    'HDFC_BASE_URL',
    'HDFC_RESPONSE_KEY'
  );
}
const missing = requiredEnvVars.filter(varName => !env[varName]);

if (missing.length > 0) {
  throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
}

export default env;
