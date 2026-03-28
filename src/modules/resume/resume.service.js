import ResumePlan from './resumePlan.model.js';
import ResumeRequest from './resumeRequest.model.js';
import ResumePaymentOrder from './resumePaymentOrder.model.js';
import logger from '../../utils/logger.js';
import env from '../../config/env.js';
import generateOrderId from '../../utils/generateOrderId.js';
import { createPaymentSession, getOrderStatus } from '../../services/hdfcPaymentService.js';
import crypto from 'crypto';

const DEFAULT_PLAN_CONFIG = {
  fresher: {
    general: 400,
    ats: 500,
    combo: 750,
  },
  upto2Years: {
    general: 600,
    ats: 750,
    combo: 1000,
  },
  twoToSevenYears: {
    general: 1500,
    ats: 2000,
    combo: 3000,
  },
  aboveSevenYears: {
    general: 2500,
    ats: 3000,
    combo: 4500,
  },
};

const EXPERIENCE_TO_PLAN_KEY = {
  FRESHER: 'fresher',
  UPTO_2_YEARS: 'upto2Years',
  TWO_TO_SEVEN_YEARS: 'twoToSevenYears',
  ABOVE_7_YEARS: 'aboveSevenYears',
};

const PLAN_TYPE_TO_KEY = {
  GENERAL: 'general',
  ATS: 'ats',
  COMBO: 'combo',
};

const normalizeStatus = (value) => String(value || '').trim().toUpperCase();

const NON_TERMINAL_STATUSES = new Set([
  'NEW',
  'PENDING_VBV',
  'AUTHORIZING',
  'STARTED',
  'AUTHORIZED',
  'CAPTURE_INITIATED',
  'VOID_INITIATED',
]);

const TERMINAL_FAILURE_STATUSES = new Set([
  'JUSPAY_DECLINED',
  'AUTHENTICATION_FAILED',
  'AUTHORIZATION_FAILED',
  'AUTO_REFUNDED',
  'VOIDED',
  'VOID_FAILED',
  'CAPTURE_FAILED',
  'FAILED',
  'FAILURE',
]);

const compareAmounts = (a, b) => Number(a).toFixed(2) === Number(b).toFixed(2);

const filterCallbackParams = (params = {}) => {
  const entries = Object.entries(params || {}).filter(([key, value]) => {
    if (key === 'signature' || key === 'signature_algorithm') {
      return false;
    }

    return value !== undefined && value !== null;
  });

  return entries.reduce((acc, [key, value]) => {
    acc[key] = String(value);
    return acc;
  }, {});
};

const buildSignaturePayload = (params = {}) => {
  const encodedPairs = Object.entries(params)
    .map(([key, value]) => [encodeURIComponent(key), encodeURIComponent(value)])
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));

  const canonical = encodedPairs
    .map(([encodedKey, encodedValue]) => `${encodedKey}=${encodedValue}`)
    .join('&');

  return encodeURIComponent(canonical);
};

const verifyHdfcSignature = ({ callbackPayload, signature }) => {
  const payloadParams = filterCallbackParams(callbackPayload);
  const payload = buildSignaturePayload(payloadParams);

  const expectedSignature = crypto
    .createHmac('sha256', env.HDFC_RESPONSE_KEY)
    .update(payload)
    .digest('base64');

  const receivedSignature = decodeURIComponent(String(signature || '')).replace(/\s/g, '+');
  const providedBuffer = Buffer.from(receivedSignature, 'utf8');
  const expectedBuffer = Buffer.from(expectedSignature, 'utf8');

  if (providedBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(providedBuffer, expectedBuffer);
};

const getOrCreateResumePlans = async () => {
  let config = await ResumePlan.findOne({ key: 'DEFAULT' }).lean();

  if (!config) {
    const created = await ResumePlan.create({
      key: 'DEFAULT',
      plans: DEFAULT_PLAN_CONFIG,
      isActive: true,
    });

    config = created.toObject();
  }

  return config;
};

const getResumePlanAmount = (planConfig, experienceLevel, planType) => {
  const expKey = EXPERIENCE_TO_PLAN_KEY[experienceLevel];
  const planKey = PLAN_TYPE_TO_KEY[planType];

  if (!expKey || !planKey) {
    throw new Error('Invalid plan selection');
  }

  const amount = planConfig?.plans?.[expKey]?.[planKey];

  if (!Number.isFinite(amount)) {
    throw new Error('Selected plan amount is not configured');
  }

  return amount;
};

const createPublicResumeRequest = async (payload, file) => {
  try {
    const planConfig = await getOrCreateResumePlans();
    const amountSnapshot = getResumePlanAmount(planConfig, payload.experienceLevel, payload.planType);

    const request = await ResumeRequest.create({
      name: payload.name,
      mobile: payload.mobile,
      experienceLevel: payload.experienceLevel,
      planType: payload.planType,
      amountSnapshot,
      hasUploadedBiodata: Boolean(file),
      existingBiodataFile: file
        ? {
            originalName: file.originalname,
            fileName: file.filename,
            mimeType: file.mimetype,
            size: file.size,
            path: file.path,
          }
        : null,
      paymentStatus: 'COMING_SOON',
      deliveryStatus: 'NOT_STARTED',
      orderStatus: 'NEW',
    });

    return request;
  } catch (error) {
    logger.error('Error in createPublicResumeRequest:', error);
    throw error;
  }
};

const buildAdminQuery = (filters = {}) => {
  const query = {};

  if (filters.orderStatus) {
    query.orderStatus = filters.orderStatus;
  }

  if (filters.paymentStatus) {
    query.paymentStatus = filters.paymentStatus;
  }

  if (filters.deliveryStatus) {
    query.deliveryStatus = filters.deliveryStatus;
  }

  if (filters.experienceLevel) {
    query.experienceLevel = filters.experienceLevel;
  }

  if (filters.search) {
    query.$or = [
      { name: { $regex: filters.search, $options: 'i' } },
      { mobile: { $regex: filters.search, $options: 'i' } },
    ];
  }

  if (filters.startDate || filters.endDate) {
    query.createdAt = {};

    if (filters.startDate) {
      query.createdAt.$gte = new Date(filters.startDate);
    }

    if (filters.endDate) {
      const end = new Date(filters.endDate);
      end.setHours(23, 59, 59, 999);
      query.createdAt.$lte = end;
    }
  }

  return query;
};

const getAdminResumeRequests = async (filters = {}, page = 1, limit = 20) => {
  try {
    const query = buildAdminQuery(filters);
    const skip = (page - 1) * limit;
    const sortBy = filters.sortBy || 'createdAt';
    const order = filters.order === 'asc' ? 1 : -1;

    const requests = await ResumeRequest.find(query)
      .sort({ [sortBy]: order })
      .skip(skip)
      .limit(limit)
      .populate('updatedBy', 'name email')
      .lean();

    const total = await ResumeRequest.countDocuments(query);

    return {
      requests,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
        hasMore: skip + requests.length < total,
        nextPage: skip + requests.length < total ? page + 1 : null,
      },
    };
  } catch (error) {
    logger.error('Error in getAdminResumeRequests:', error);
    throw error;
  }
};

const getResumeRequestById = async (requestId) => {
  const request = await ResumeRequest.findById(requestId)
    .populate('updatedBy', 'name email')
    .lean();

  if (!request) {
    throw new Error('Resume request not found');
  }

  return request;
};

const updateResumeRequest = async (requestId, payload, actorId) => {
  const request = await ResumeRequest.findById(requestId);

  if (!request) {
    throw new Error('Resume request not found');
  }

  if (typeof payload.orderStatus === 'string') {
    request.orderStatus = payload.orderStatus;
  }

  if (typeof payload.paymentStatus === 'string') {
    request.paymentStatus = payload.paymentStatus;
  }

  if (typeof payload.deliveryStatus === 'string') {
    request.deliveryStatus = payload.deliveryStatus;
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'adminNotes')) {
    request.adminNotes = payload.adminNotes || null;
  }

  request.updatedBy = actorId;
  await request.save();

  return request;
};

const updateResumePlans = async (plans, actorId) => {
  const existing = await getOrCreateResumePlans();

  const updated = await ResumePlan.findOneAndUpdate(
    { _id: existing._id },
    {
      $set: {
        plans,
        updatedBy: actorId,
      },
    },
    { new: true }
  ).lean();

  return updated;
};

const initiateResumePayment = async ({ requestId }) => {
  const request = await ResumeRequest.findById(requestId);

  if (!request) {
    throw new Error('Resume request not found');
  }

  if (request.orderStatus === 'CANCELLED') {
    throw new Error('Cancelled request cannot be paid');
  }

  if (request.paymentStatus === 'PAID') {
    throw new Error('This request is already paid');
  }

  const orderId = generateOrderId();

  await ResumePaymentOrder.create({
    orderId,
    resumeRequestId: request._id,
    amount: request.amountSnapshot,
    customerName: request.name,
    customerMobile: request.mobile,
    status: 'PENDING',
    metadata: {
      requestSnapshot: {
        experienceLevel: request.experienceLevel,
        planType: request.planType,
      },
    },
  });

  const [firstName, ...restName] = String(request.name || 'Candidate').split(' ');
  const payload = {
    order_id: orderId,
    amount: request.amountSnapshot,
    currency: 'INR',
    customer_id: request.mobile,
    customer_email: `${request.mobile}@resume-builder.local`,
    customer_phone: request.mobile,
    payment_page_client_id: env.HDFC_CLIENT_ID,
    action: 'paymentPage',
    return_url: env.RESUME_PAYMENT_RETURN_URL,
    description: `Resume Builder Plan - ${request.planType}`,
    first_name: firstName || 'Candidate',
    last_name: restName.join(' ') || 'User',
  };

  const session = await createPaymentSession(payload);
  const paymentUrl = session?.payment_links?.web;

  if (!paymentUrl) {
    throw new Error('Bank session created but payment URL missing');
  }

  request.paymentStatus = 'PENDING';
  request.paymentOrderId = orderId;
  request.bankStatus = 'SESSION_CREATED';
  await request.save();

  return {
    orderId,
    requestId: request._id,
    paymentUrl,
  };
};

const applyTerminalPaymentSuccess = async ({ paymentOrder, request, orderStatus }) => {
  paymentOrder.status = 'SUCCESS';
  paymentOrder.bankStatus = normalizeStatus(orderStatus?.status) || 'CHARGED';
  paymentOrder.transactionId = orderStatus?.txn_id || paymentOrder.transactionId;
  paymentOrder.paymentMethod = orderStatus?.payment_method || paymentOrder.paymentMethod;
  paymentOrder.verifiedAt = new Date();
  paymentOrder.metadata = {
    ...paymentOrder.metadata,
    verifyResponse: orderStatus,
  };

  request.paymentStatus = 'PAID';
  request.orderStatus = request.orderStatus === 'NEW' ? 'IN_PROGRESS' : request.orderStatus;
  request.bankStatus = paymentOrder.bankStatus;
  request.transactionId = paymentOrder.transactionId;
  request.paymentVerifiedAt = paymentOrder.verifiedAt;
  request.paymentOrderId = paymentOrder.orderId;

  await paymentOrder.save();
  await request.save();

  return {
    orderId: paymentOrder.orderId,
    status: paymentOrder.status,
    bankStatus: paymentOrder.bankStatus,
    requestId: request._id,
  };
};

const verifyResumePaymentAndSync = async ({ orderId, callbackPayload }) => {
  const paymentOrder = await ResumePaymentOrder.findOne({ orderId });

  if (!paymentOrder) {
    throw new Error('Invalid resume payment orderId');
  }

  const request = await ResumeRequest.findById(paymentOrder.resumeRequestId);
  if (!request) {
    throw new Error('Resume request not found');
  }

  if (['SUCCESS', 'FAILED', 'REFUNDED'].includes(paymentOrder.status)) {
    return {
      orderId,
      status: paymentOrder.status,
      bankStatus: paymentOrder.bankStatus,
      requestId: request._id,
      alreadyProcessed: true,
    };
  }

  const signatureAlgorithm = callbackPayload?.signature_algorithm;
  if (signatureAlgorithm && String(signatureAlgorithm).toUpperCase() !== 'HMAC-SHA256') {
    throw new Error('Unsupported signature algorithm');
  }

  const isSignatureValid = verifyHdfcSignature({
    callbackPayload,
    signature: callbackPayload?.signature,
  });

  if (!isSignatureValid) {
    paymentOrder.bankStatus = 'SIGNATURE_MISMATCH';
    paymentOrder.status = 'PENDING';
    paymentOrder.metadata = {
      ...paymentOrder.metadata,
      callbackPayload,
      callbackSignatureValid: false,
    };
    await paymentOrder.save();
  }

  const orderStatus = await getOrderStatus(orderId, paymentOrder.customerMobile);
  const bankStatus = normalizeStatus(orderStatus?.status);

  if (bankStatus === 'CHARGED') {
    const amountMatches = compareAmounts(orderStatus?.amount, paymentOrder.amount);

    if (!amountMatches) {
      paymentOrder.status = 'FAILED';
      paymentOrder.bankStatus = 'AMOUNT_MISMATCH';
      paymentOrder.metadata = {
        ...paymentOrder.metadata,
        verifyResponse: orderStatus,
      };
      request.paymentStatus = 'FAILED';
      request.bankStatus = paymentOrder.bankStatus;
      await paymentOrder.save();
      await request.save();

      return {
        orderId,
        status: paymentOrder.status,
        bankStatus: paymentOrder.bankStatus,
        requestId: request._id,
      };
    }

    return applyTerminalPaymentSuccess({
      paymentOrder,
      request,
      orderStatus,
    });
  }

  if (TERMINAL_FAILURE_STATUSES.has(bankStatus)) {
    paymentOrder.status = 'FAILED';
    paymentOrder.bankStatus = bankStatus;
    paymentOrder.metadata = {
      ...paymentOrder.metadata,
      verifyResponse: orderStatus,
    };

    request.paymentStatus = 'FAILED';
    request.bankStatus = bankStatus;

    await paymentOrder.save();
    await request.save();

    return {
      orderId,
      status: paymentOrder.status,
      bankStatus,
      requestId: request._id,
    };
  }

  paymentOrder.status = 'PENDING';
  paymentOrder.bankStatus = bankStatus || 'PENDING';
  paymentOrder.metadata = {
    ...paymentOrder.metadata,
    verifyResponse: orderStatus,
  };
  await paymentOrder.save();

  request.paymentStatus = 'PENDING';
  request.bankStatus = paymentOrder.bankStatus;
  await request.save();

  return {
    orderId,
    status: paymentOrder.status,
    bankStatus: paymentOrder.bankStatus,
    requestId: request._id,
    pending: NON_TERMINAL_STATUSES.has(paymentOrder.bankStatus) || !bankStatus,
  };
};

const getResumePaymentStatus = async ({ orderId }) => {
  const paymentOrder = await ResumePaymentOrder.findOne({ orderId }).populate('resumeRequestId').lean();

  if (!paymentOrder) {
    throw new Error('Resume payment order not found');
  }

  return {
    orderId: paymentOrder.orderId,
    status: paymentOrder.status,
    bankStatus: paymentOrder.bankStatus,
    amount: paymentOrder.amount,
    requestId: paymentOrder?.resumeRequestId?._id || null,
    paymentMethod: paymentOrder.paymentMethod,
    transactionId: paymentOrder.transactionId,
  };
};

export {
  DEFAULT_PLAN_CONFIG,
  getOrCreateResumePlans,
  createPublicResumeRequest,
  initiateResumePayment,
  verifyResumePaymentAndSync,
  getResumePaymentStatus,
  getAdminResumeRequests,
  getResumeRequestById,
  updateResumeRequest,
  updateResumePlans,
};
