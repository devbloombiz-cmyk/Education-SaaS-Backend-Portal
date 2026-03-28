import crypto from 'crypto';
import env from '../config/env.js';

/**
 * Generate a random OTP of specified length
 * @param {number} length - Length of OTP to generate
 * @returns {string} - OTP string
 */
const generateOTP = (length = env.OTP_LENGTH) => {
  const digits = '0123456789';
  let otp = '';
  const randomBytes = crypto.randomBytes(length);

  for (let i = 0; i < length; i++) {
    otp += digits[randomBytes[i] % 10];
  }

  return otp;
};

/**
 * Hash OTP using SHA-256
 * @param {string} otp - Plain text OTP
 * @returns {string} - Hashed OTP
 */
const hashOTP = (otp) => {
  return crypto.createHash('sha256').update(otp).digest('hex');
};

/**
 * Verify OTP against hash
 * @param {string} otp - Plain text OTP
 * @param {string} hashedOTP - Hashed OTP
 * @returns {boolean} - Is OTP valid
 */
const compareOTP  = (otp, hashedOTP) => {
  const hashInput = crypto.createHash('sha256').update(otp).digest('hex');
  return hashInput === hashedOTP;
};

/**
 * Check if OTP is expired
 * @param {Date} createdAt - OTP creation timestamp
 * @returns {boolean} - Is OTP expired
 */
const isOTPExpired = (createdAt) => {
  const createdAtDate = new Date(createdAt);

  if (!createdAt || Number.isNaN(createdAtDate.getTime())) {
    return true;
  }

  const expiryTime = new Date(createdAtDate.getTime() + env.OTP_EXPIRY_MINUTES * 60 * 1000);
  return new Date() > expiryTime;
};

export { generateOTP, hashOTP, compareOTP , isOTPExpired };
