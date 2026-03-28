import Razorpay from 'razorpay';
import env from './env.js';
import logger from '../utils/logger.js';

let razorpayInstance;

const initRazorpay = () => {
  if (razorpayInstance) {
    return razorpayInstance;
  }

  try {
    razorpayInstance = new Razorpay({
      key_id: env.RAZORPAY_KEY_ID,
      key_secret: env.RAZORPAY_KEY_SECRET,
    });

    logger.info('Razorpay initialized successfully');
    return razorpayInstance;
  } catch (error) {
    logger.error('Error initializing Razorpay:', error);
    throw new Error('Failed to initialize Razorpay');
  }
};

const getRazorpayInstance = () => {
  if (!razorpayInstance) {
    return initRazorpay();
  }
  return razorpayInstance;
};

export { initRazorpay, getRazorpayInstance };
