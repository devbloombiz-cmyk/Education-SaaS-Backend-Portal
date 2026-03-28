import axios from 'axios';
import env from '../config/env.js';

const encodedApiKey = Buffer.from(env.HDFC_API_KEY || '', 'utf-8').toString('base64');

const buildHeaders = (customerId) => ({
  Authorization: `Basic ${encodedApiKey}`,
  'Content-Type': 'application/json',
  'x-merchantid': env.HDFC_MERCHANT_ID,
  'x-customerid': String(customerId),
  'x-resellerid': env.HDFC_RESELLER_ID,
});

const hdfcClient = axios.create({
  baseURL: env.HDFC_BASE_URL,
  timeout: 15000,
});

const mapBankError = (error, fallbackMessage) => {
  const upstreamStatus = error?.response?.status || null;
  const statusCode = upstreamStatus || 502;
  const bankMessage =
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.message ||
    fallbackMessage;

  const mapped = new Error(String(bankMessage));
  mapped.statusCode = statusCode;
  mapped.upstreamStatus = upstreamStatus;
  mapped.isUpstreamBankError = true;
  mapped.bankResponse = error?.response?.data || null;
  return mapped;
};

const createPaymentSession = async (data) => {
  try {
    const response = await hdfcClient.post('/session', data, {
      headers: buildHeaders(data.customer_id),
    });

    return response.data;
  } catch (error) {
    throw mapBankError(error, 'HDFC session creation failed');
  }
};

const getOrderStatus = async (orderId, customerId) => {
  try {
    const response = await hdfcClient.get(`/orders/${orderId}`, {
      headers: buildHeaders(customerId),
    });

    return response.data;
  } catch (error) {
    throw mapBankError(error, 'HDFC order status fetch failed');
  }
};

const createRefund = async ({ orderId, customerId, amount, uniqueRequestId }) => {
  const payload = {
    amount,
    unique_request_id: uniqueRequestId,
  };

  try {
    const response = await hdfcClient.post(`/orders/${orderId}/refunds`, payload, {
      headers: buildHeaders(customerId),
    });

    return response.data;
  } catch (error) {
    throw mapBankError(error, 'HDFC refund failed');
  }
};

export { createPaymentSession, getOrderStatus, createRefund };
