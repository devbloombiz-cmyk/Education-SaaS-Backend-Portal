import crypto from 'crypto';
import Course from '../course/course.schema.js';
import Enrollment from '../enrollment/enrollment.schema.js';
import User from '../user/user.schema.js';
import Order from './order.schema.js';
import Progress from '../progress/progress.schema.js';
import { enrollStudent } from '../enrollment/enrollment.service.js';
import { initializeProgressForEnrollment } from '../progress/progress.service.js';
import { incrementEnrollmentCount } from '../course/course.service.js';
import { createPaymentSession, getOrderStatus, createRefund } from '../../services/hdfcPaymentService.js';
import generateOrderId from '../../utils/generateOrderId.js';
import env from '../../config/env.js';
import paymentLogger from './payment.logger.js';

const compareAmounts = (a, b) => Number(a).toFixed(2) === Number(b).toFixed(2);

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

const buildSignaturePayloadCandidates = (params = {}) => {
  const rawPairs = Object.entries(params).map(([key, value]) => [String(key), String(value)]);

  const sortedRaw = [...rawPairs].sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
  const sortedEncoded = sortedRaw.map(([key, value]) => [encodeURIComponent(key), encodeURIComponent(value)]);

  const canonicalRaw = sortedRaw.map(([key, value]) => `${key}=${value}`).join('&');
  const canonicalEncoded = sortedEncoded
    .map(([encodedKey, encodedValue]) => `${encodedKey}=${encodedValue}`)
    .join('&');

  return Array.from(
    new Set([
      encodeURIComponent(canonicalEncoded),
      canonicalEncoded,
      canonicalRaw,
    ])
  );
};

const verifyHdfcSignature = ({ callbackPayload, signature }) => {
  const payloadParams = filterCallbackParams(callbackPayload);
  const payloadCandidates = [buildSignaturePayload(payloadParams), ...buildSignaturePayloadCandidates(payloadParams)];
  const receivedSignature = decodeURIComponent(String(signature || '')).replace(/\s/g, '+');

  return payloadCandidates.some((payload) => {
    const expectedSignature = crypto
      .createHmac('sha256', env.HDFC_RESPONSE_KEY)
      .update(payload)
      .digest('base64');

    const providedBuffer = Buffer.from(receivedSignature, 'utf8');
    const expectedBuffer = Buffer.from(expectedSignature, 'utf8');

    if (providedBuffer.length !== expectedBuffer.length) {
      return false;
    }

    return crypto.timingSafeEqual(providedBuffer, expectedBuffer);
  });
};

const finalizeSuccessfulOrder = async ({ order, orderStatus }) => {
  const existingEnrollment = await Enrollment.findOne({
    studentId: order.userId,
    courseId: order.courseId,
  });

  if (!existingEnrollment) {
    const enrollment = await enrollStudent(
      order.userId,
      order.courseId,
      orderStatus?.txn_id || null,
      order.orderId
    );
    await initializeProgressForEnrollment(enrollment._id);
    await incrementEnrollmentCount(order.courseId);
  }

  order.status = 'SUCCESS';
  order.bankStatus = normalizeStatus(orderStatus?.status) || 'CHARGED';
  order.transactionId = orderStatus?.txn_id || order.transactionId;
  order.paymentMethod = orderStatus?.payment_method || order.paymentMethod;
  order.verifiedAt = new Date();
  order.metadata = {
    ...order.metadata,
    verifyResponse: orderStatus,
  };
  await order.save();

  paymentLogger.info('Payment success', {
    channel: 'payment',
    orderId: order.orderId,
    transactionId: order.transactionId,
  });

  return {
    order,
    status: order.status,
    bankStatus: order.bankStatus,
    statusId: orderStatus?.status_id,
    reason: 'charged',
  };
};

const syncOrderWithGateway = async ({ order }) => {
  const orderStatus = await getOrderStatus(order.orderId, String(order.userId));
  const bankStatus = normalizeStatus(orderStatus?.status);
  const statusId = orderStatus?.status_id;

  if (bankStatus === 'CHARGED') {
    const amountMatches = compareAmounts(orderStatus?.amount, order.amount);

    if (!amountMatches) {
      order.status = 'FAILED';
      order.bankStatus = 'AMOUNT_MISMATCH';
      order.metadata = {
        ...order.metadata,
        verifyResponse: orderStatus,
      };
      await order.save();

      paymentLogger.warn('Payment verification failed: amount mismatch', {
        channel: 'payment',
        orderId: order.orderId,
      });

      return {
        order,
        status: order.status,
        bankStatus,
        statusId,
        reason: 'amount_mismatch',
      };
    }

    return finalizeSuccessfulOrder({ order, orderStatus });
  }

  if (TERMINAL_FAILURE_STATUSES.has(bankStatus)) {
    order.status = 'FAILED';
    order.bankStatus = bankStatus;
    order.metadata = {
      ...order.metadata,
      verifyResponse: orderStatus,
    };
    await order.save();

    paymentLogger.warn('Payment terminal failure status', {
      channel: 'payment',
      orderId: order.orderId,
      bankStatus,
    });

    return {
      order,
      status: order.status,
      bankStatus,
      statusId,
      reason: 'bank_terminal_failure',
    };
  }

  if (NON_TERMINAL_STATUSES.has(bankStatus) || !bankStatus) {
    order.status = 'PENDING';
    order.bankStatus = bankStatus || order.bankStatus || 'PENDING';
    order.metadata = {
      ...order.metadata,
      verifyResponse: orderStatus,
    };
    await order.save();

    paymentLogger.info('Payment pending, awaiting terminal status', {
      channel: 'payment',
      orderId: order.orderId,
      bankStatus,
    });

    return {
      order,
      status: order.status,
      bankStatus: order.bankStatus,
      statusId,
      reason: 'pending_from_gateway',
    };
  }

  order.status = 'PENDING';
  order.bankStatus = bankStatus;
  order.metadata = {
    ...order.metadata,
    verifyResponse: orderStatus,
  };
  await order.save();

  return {
    order,
    status: order.status,
    bankStatus,
    statusId,
    reason: 'unknown_bank_status',
  };
};

const initiatePayment = async ({ userId, courseId }) => {
  try {
    const user = await User.findById(userId);
    if (!user || !user.isActive) {
      throw new Error('User not found or inactive');
    }

    const course = await Course.findById(courseId);
    if (!course || !course.isActive || !course.isPublished) {
      throw new Error('Course not found');
    }

    const alreadyEnrolled = await Enrollment.findOne({ studentId: userId, courseId });
    if (alreadyEnrolled) {
      throw new Error('Already enrolled');
    }

    const orderId = generateOrderId();

    await Order.create({
      orderId,
      userId,
      courseId,
      amount: course.price,
      status: 'PENDING',
      metadata: {
        currency: course.currency || 'INR',
      },
    });

    const firstName = String(user.name || 'Student').split(' ')[0] || 'Student';
    const lastName = String(user.name || 'User').split(' ').slice(1).join(' ') || 'User';

    const payload = {
      order_id: orderId,
      amount: course.price,
      currency: course.currency || 'INR',
      customer_id: String(user._id),
      customer_email: user.email || `${user.mobile}@no-email.local`,
      customer_phone: user.mobile,
      payment_page_client_id: env.HDFC_CLIENT_ID,
      action: 'paymentPage',
      return_url: env.PAYMENT_RETURN_URL,
      description: `Course Purchase - ${course.title}`,
      first_name: firstName,
      last_name: lastName,
    };

    const session = await createPaymentSession( payload);
    const paymentUrl = session?.payment_links?.web;

    if (!paymentUrl) {
      throw new Error('Bank session created but payment URL missing');
    }

    paymentLogger.info('Payment session created', {
      channel: 'payment',
      orderId,
      userId,
      courseId,
    });

    return {
      paymentUrl,
      orderId,
    };
  } catch (error) {
    paymentLogger.error('Payment session creation failed', {
      channel: 'payment',
      userId,
      courseId,
      error: error.message,
    });
    throw error;
  }
};

const verifyPaymentAndGrantAccess = async ({ orderId, callbackPayload }) => {
  try {
    const order = await Order.findOne({ orderId });
    if (!order) {
      throw new Error('Invalid orderId');
    }

    if (['SUCCESS', 'FAILED', 'REFUNDED'].includes(order.status)) {
      return {
        order,
        status: order.status,
        bankStatus: order.bankStatus,
        reason: 'already_processed',
        alreadyProcessed: true,
      };
    }

    const signature = callbackPayload?.signature;
    const signatureAlgorithm = callbackPayload?.signature_algorithm;

    if (signatureAlgorithm && String(signatureAlgorithm).toUpperCase() !== 'HMAC-SHA256') {
      throw new Error('Unsupported signature algorithm');
    }

    // Important security logic: verify callback signature before trusting callback fields.
    const isSignatureValid = verifyHdfcSignature({
      callbackPayload,
      signature,
    });

    if (!isSignatureValid) {
      order.status = order.status === 'REFUNDED' ? order.status : 'PENDING';
      order.bankStatus = 'SIGNATURE_MISMATCH';
      order.metadata = {
        ...order.metadata,
        callbackPayload,
        callbackSignatureValid: false,
      };
      await order.save();

      try {
        const syncResult = await syncOrderWithGateway({ order });
        return {
          ...syncResult,
          reason:
            syncResult?.status === 'SUCCESS'
              ? 'signature_mismatch_but_charged'
              : 'signature_mismatch_gateway_synced',
          alreadyProcessed: false,
        };
      } catch (syncError) {
        paymentLogger.warn('Gateway sync failed after signature mismatch', {
          channel: 'payment',
          orderId,
          error: syncError.message,
        });

        return {
          order,
          status: order.status,
          bankStatus: order.bankStatus,
          statusId: callbackPayload?.status_id,
          reason: 'signature_mismatch_pending_sync',
          alreadyProcessed: false,
        };
      }
    }

    const result = await syncOrderWithGateway({ order });
    result.alreadyProcessed = false;
    return result;
  } catch (error) {
    paymentLogger.error('Payment verification error', {
      channel: 'payment',
      orderId,
      error: error.message,
    });
    throw error;
  }
};

const refundPayment = async ({ orderId, amount, uniqueRequestId }) => {
  try {
    const order = await Order.findOne({ orderId });
    if (!order) {
      throw new Error('Invalid orderId');
    }

    if (order.status !== 'SUCCESS') {
      throw new Error('Only successful orders can be refunded');
    }

    if (!compareAmounts(amount, order.amount)) {
      throw new Error('Refund amount must match original order amount');
    }

    const refundResponse = await createRefund({
      orderId,
      customerId: String(order.userId),
      amount,
      uniqueRequestId,
    });

    order.status = 'REFUNDED';
    order.metadata = {
      ...order.metadata,
      refund: refundResponse,
    };
    await order.save();

    paymentLogger.info('Refund processed', {
      channel: 'payment',
      orderId,
      uniqueRequestId,
    });

    return {
      orderId: order.orderId,
      status: order.status,
      refund: refundResponse,
    };
  } catch (error) {
    paymentLogger.error('Refund failed', {
      channel: 'payment',
      orderId,
      uniqueRequestId,
      error: error.message,
    });
    throw error;
  }
};

const getOrderPaymentStatus = async ({ orderId, userId }) => {
  const query = { orderId };

  if (userId) {
    query.userId = userId;
  }

  const order = await Order.findOne(query)
    .populate('courseId', 'title price currency')
    .populate('userId', 'name email mobile');

  if (!order) {
    throw new Error('Order not found');
  }

  return order;
};

const getOrderPaymentStatusWithGatewaySync = async ({ orderId, userId }) => {
  const query = { orderId };

  if (userId) {
    query.userId = userId;
  }

  const order = await Order.findOne(query);

  if (!order) {
    throw new Error('Order not found');
  }

  if (order.status !== 'SUCCESS' && order.status !== 'REFUNDED') {
    try {
      await syncOrderWithGateway({ order });
    } catch (error) {
      paymentLogger.warn('Order status sync failed, returning local status', {
        channel: 'payment',
        orderId,
        error: error.message,
      });
    }
  }

  return Order.findOne(query)
    .populate('courseId', 'title price currency')
    .populate('userId', 'name email mobile');
};

const getPaymentsForExport = async (filters = {}) => {
  const query = {};

  if (filters.courseId) {
    query.courseId = filters.courseId;
  }

  if (filters.userId) {
    query.userId = filters.userId;
  }

  if (filters.status) {
    query.status = filters.status;
  }

  const orders = await Order.find(query)
    .sort({ createdAt: -1 })
    .populate('userId', 'name email mobile')
    .populate('courseId', 'title price')
    .lean();

  return orders;
};

const getStudentOrdersDashboard = async ({ userId, page = 1, limit = 10, status }) => {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 10));
  const skip = (safePage - 1) * safeLimit;

  const query = { userId };
  if (status) {
    query.status = status;
  }

  const [orders, total] = await Promise.all([
    Order.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .populate('courseId', 'title thumbnail price currency totalVideos')
      .lean(),
    Order.countDocuments(query),
  ]);

  const courseIds = orders
    .map((item) => item?.courseId?._id)
    .filter(Boolean)
    .map((id) => id.toString());

  const enrollments = await Enrollment.find({
    studentId: userId,
    courseId: { $in: courseIds },
  })
    .select('_id courseId status enrollmentDate overallProgress completionPercentage isCompleted')
    .lean();

  const enrollmentMap = new Map(
    enrollments.map((item) => [item.courseId.toString(), item])
  );

  const enrollmentIds = enrollments.map((item) => item._id);
  const progressRows = enrollmentIds.length
    ? await Progress.aggregate([
        { $match: { enrollmentId: { $in: enrollmentIds } } },
        {
          $group: {
            _id: '$enrollmentId',
            totalVideos: { $sum: 1 },
            completedVideos: {
              $sum: {
                $cond: [{ $eq: ['$isCompleted', true] }, 1, 0],
              },
            },
          },
        },
      ])
    : [];

  const progressMap = new Map(progressRows.map((item) => [String(item._id), item]));

  const items = orders.map((order) => {
    const courseKey = order?.courseId?._id?.toString();
    const enrollment = courseKey ? enrollmentMap.get(courseKey) : null;
    const progress = enrollment ? progressMap.get(String(enrollment._id)) : null;

    return {
      order,
      receipt: {
        orderId: order.orderId,
        transactionId: order.transactionId,
        amount: order.amount,
        status: order.status,
        paymentMethod: order.paymentMethod,
        paidAt: order.verifiedAt,
      },
      enrollment,
      progress: enrollment
        ? {
            overallProgress: enrollment.overallProgress,
            completionPercentage: enrollment.completionPercentage,
            isCompleted: enrollment.isCompleted,
            totalVideos: progress?.totalVideos || 0,
            completedVideos: progress?.completedVideos || 0,
          }
        : null,
    };
  });

  return {
    items,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      pages: Math.ceil(total / safeLimit),
    },
  };
};

const getReceiptByOrderId = async ({ orderId, requesterUserId, canViewAll }) => {
  const query = { orderId };
  if (!canViewAll) {
    query.userId = requesterUserId;
  }

  const order = await Order.findOne(query)
    .populate('courseId', 'title price currency')
    .populate('userId', 'name email mobile')
    .lean();

  if (!order) {
    throw new Error('Order not found');
  }

  return {
    receiptNo: `RCPT-${order.orderId}`,
    orderId: order.orderId,
    transactionId: order.transactionId,
    status: order.status,
    bankStatus: order.bankStatus,
    paymentMethod: order.paymentMethod,
    amount: order.amount,
    paidAt: order.verifiedAt,
    customer: order.userId,
    course: order.courseId,
    createdAt: order.createdAt,
  };
};

const getOrdersForAdmin = async ({
  page = 1,
  limit = 20,
  status,
  fromDate,
  toDate,
  search,
  sortBy = 'createdAt',
  order = 'desc',
}) => {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const skip = (safePage - 1) * safeLimit;

  const query = {};

  if (status) {
    query.status = status;
  }

  if (fromDate || toDate) {
    query.createdAt = {};
    if (fromDate) {
      query.createdAt.$gte = new Date(fromDate);
    }
    if (toDate) {
      query.createdAt.$lte = new Date(toDate);
    }
  }

  if (search) {
    query.$or = [
      { orderId: { $regex: search, $options: 'i' } },
      { transactionId: { $regex: search, $options: 'i' } },
    ];
  }

  const sortDirection = String(order).toLowerCase() === 'asc' ? 1 : -1;
  const allowedSortBy = ['createdAt', 'amount', 'verifiedAt', 'status'];
  const finalSortBy = allowedSortBy.includes(sortBy) ? sortBy : 'createdAt';

  const [items, total] = await Promise.all([
    Order.find(query)
      .sort({ [finalSortBy]: sortDirection })
      .skip(skip)
      .limit(safeLimit)
      .populate('userId', 'name email mobile')
      .populate('courseId', 'title price currency')
      .lean(),
    Order.countDocuments(query),
  ]);

  return {
    items,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      pages: Math.ceil(total / safeLimit),
    },
  };
};

const getAdminPaymentSummary = async ({ fromDate, toDate } = {}) => {
  const match = {};

  if (fromDate || toDate) {
    match.createdAt = {};
    if (fromDate) {
      match.createdAt.$gte = new Date(fromDate);
    }
    if (toDate) {
      match.createdAt.$lte = new Date(toDate);
    }
  }

  const [summary] = await Order.aggregate([
    { $match: match },
    {
      $group: {
        _id: null,
        totalOrders: { $sum: 1 },
        pendingOrders: {
          $sum: { $cond: [{ $eq: ['$status', 'PENDING'] }, 1, 0] },
        },
        successOrders: {
          $sum: { $cond: [{ $eq: ['$status', 'SUCCESS'] }, 1, 0] },
        },
        failedOrders: {
          $sum: { $cond: [{ $eq: ['$status', 'FAILED'] }, 1, 0] },
        },
        refundedOrders: {
          $sum: { $cond: [{ $eq: ['$status', 'REFUNDED'] }, 1, 0] },
        },
        grossRevenue: {
          $sum: { $cond: [{ $eq: ['$status', 'SUCCESS'] }, '$amount', 0] },
        },
      },
    },
  ]);

  return (
    summary || {
      totalOrders: 0,
      pendingOrders: 0,
      successOrders: 0,
      failedOrders: 0,
      refundedOrders: 0,
      grossRevenue: 0,
    }
  );
};

export {
  initiatePayment,
  verifyPaymentAndGrantAccess,
  refundPayment,
  getOrderPaymentStatus,
  getOrderPaymentStatusWithGatewaySync,
  getPaymentsForExport,
  getStudentOrdersDashboard,
  getReceiptByOrderId,
  getOrdersForAdmin,
  getAdminPaymentSummary,
};
