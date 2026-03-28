import crypto from 'crypto';

const generateOrderId = () => {
  const timestampPart = Date.now().toString(36).toUpperCase();
  const randomPart = crypto.randomBytes(5).toString('hex').toUpperCase();
  return `ORD${timestampPart}${randomPart}`.slice(0, 20);
};

export default generateOrderId;
