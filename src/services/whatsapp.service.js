import axios from 'axios';
import env from '../config/env.js';
import logger from '../utils/logger.js';

const OTP_TEMPLATE_NAME = 'otp';
const OTP_LANGUAGE_CODE = 'en';
const INDIAN_COUNTRY_CODE = '91';
const DEFAULT_TIMEOUT_MS = 10000;
const MAX_RETRIES = 1;

const isRetryableError = (error) => {
  const status = error?.response?.status;

  if (typeof status === 'number') {
    return status >= 500 || status === 429;
  }

  return Boolean(error?.code);
};

const normalizeIndianMobile = (mobile) => {
  const raw = String(mobile || '').trim();
  const digits = raw.replace(/\D/g, '');

  let tenDigit = digits;
  if (digits.length === 12 && digits.startsWith(INDIAN_COUNTRY_CODE)) {
    tenDigit = digits.slice(2);
  }

  if (!/^\d{10}$/.test(tenDigit)) {
    throw new Error('Invalid mobile format. Expected 10 digits');
  }

  return `${INDIAN_COUNTRY_CODE}${tenDigit}`;
};

const buildTemplatePayload = (mobile, otp) => {
  const components = [
    {
      type: 'body',
      parameters: [
        {
          type: 'text',
          text: String(otp),
        },
      ],
    },
  ];

  // Bonvoice templates often include a URL button in approved templates.
  // Keep payload empty by default to mirror provider sample.
  if (env.BONVOICE_INCLUDE_URL_BUTTON !== 'false') {
    components.push({
      type: 'button',
      sub_type: 'url',
      index: '0',
      parameters: [
        {
          type: 'payload',
          payload: env.BONVOICE_URL_BUTTON_PAYLOAD || '',
        },
      ],
    });
  }

  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: normalizeIndianMobile(mobile),
    type: 'template',
    template: {
      name: OTP_TEMPLATE_NAME,
      language: { code: OTP_LANGUAGE_CODE },
      components,
    },
  };
};

const sendBonvoiceRequest = async (payload) => {
  if (!env.BONVOICE_URL || !env.BONVOICE_API_KEY) {
    throw new Error('WhatsApp provider is not configured');
  }

  return axios.post(env.BONVOICE_URL, payload, {
    timeout: env.BONVOICE_TIMEOUT_MS || DEFAULT_TIMEOUT_MS,
    headers: {
      apikey: env.BONVOICE_API_KEY,
      'Content-Type': 'application/json',
    },
  });
};

const sendWhatsAppOTP = async (mobile, otp) => {
  const payload = buildTemplatePayload(mobile, otp);
  const to = payload.to;

  logger.info('OTP request trigger', { channel: 'whatsapp', to });

  if (!env.BONVOICE_API_KEY || !env.BONVOICE_URL) {
    if (env.BONVOICE_STRICT_MODE) {
      throw new Error('WhatsApp OTP provider not configured on server');
    }

    logger.warn('WhatsApp provider config missing, skipping external send in non-strict mode', {
      channel: 'whatsapp',
      to,
      strictMode: env.BONVOICE_STRICT_MODE,
    });

    return {
      simulated: true,
      skipped: true,
      reason: 'provider_not_configured',
    };
  }

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      const response = await sendBonvoiceRequest(payload);

      logger.info('WhatsApp API response', {
        channel: 'whatsapp',
        to,
        status: response.status,
      });

      return response.data;
    } catch (error) {
      const status = error?.response?.status;
      const providerData = error?.response?.data;
      const isLastAttempt = attempt >= MAX_RETRIES;

      logger.error('WhatsApp OTP delivery failed', {
        channel: 'whatsapp',
        to,
        attempt: attempt + 1,
        status,
        message: error.message,
        providerData,
      });

      if (isLastAttempt || !isRetryableError(error)) {
        throw new Error('Unable to send OTP message right now. Please try again.');
      }
    }
  }

  throw new Error('Unable to send OTP message right now. Please try again.');
};

export {
  sendWhatsAppOTP,
  normalizeIndianMobile,
};
