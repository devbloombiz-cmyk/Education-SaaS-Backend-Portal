import { sendSuccess, sendError } from '../../utils/response.js';
import {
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
} from './payment.service.js';
import logger from '../../utils/logger.js';
import env from '../../config/env.js';

const buildRedirectUrl = (baseUrl, params = {}) => {
  try {
    const url = new URL(baseUrl);
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    });
    return url.toString();
  } catch {
    return baseUrl;
  }
};

const paymentResultRedirectBase =
  env.PAYMENT_RESULT_REDIRECT_URL ||
  env.PAYMENT_SUCCESS_REDIRECT_URL ||
  env.PAYMENT_FAILED_REDIRECT_URL;

const createPaymentHandler = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const { courseId } = req.body;

    if (!userId) {
      return sendError(res, 401, 'Unauthorized', 'UNAUTHORIZED');
    }

    const payment = await initiatePayment({ userId, courseId });

    return sendSuccess(res, payment, 200, 'Payment initiated successfully');
  } catch (error) {
    logger.error('Error in createPaymentHandler:', error);

    const message = error?.message || error?.error?.description || 'Failed to initiate payment';

    if (message.includes('Course not found')) {
      return sendError(res, 404, 'Course not found', 'COURSE_NOT_FOUND');
    }

    if (message.includes('Already enrolled')) {
      return sendError(res, 409, 'Already enrolled', 'ALREADY_ENROLLED');
    }

    if (message.includes('User not found')) {
      return sendError(res, 404, 'User not found', 'USER_NOT_FOUND');
    }

    // Important: upstream gateway auth failures must NOT be returned as 401,
    // otherwise frontend auth interceptors can incorrectly log out the student.
    if (error?.isUpstreamBankError) {
      const upstreamStatus = Number(error?.upstreamStatus || error?.statusCode || 0);

      if (upstreamStatus === 401 || upstreamStatus === 403) {
        return sendError(
          res,
          502,
          'Payment gateway authentication/configuration error. Please contact support.',
          'PAYMENT_GATEWAY_AUTH_ERROR'
        );
      }

      if (upstreamStatus === 429) {
        return sendError(
          res,
          503,
          'Payment gateway is rate-limiting requests. Please try again shortly.',
          'PAYMENT_GATEWAY_RATE_LIMITED'
        );
      }

      if (upstreamStatus >= 400) {
        return sendError(
          res,
          502,
          'Payment gateway is temporarily unavailable. Please try again shortly.',
          'PAYMENT_GATEWAY_ERROR'
        );
      }
    }

    const statusCode = error?.statusCode || 500;
    return sendError(res, statusCode, message, 'PAYMENT_INITIATE_ERROR');
  }
};

const verifyPaymentHandler = async (req, res) => {
  try {
    const payload = { ...req.body, ...req.query };
    const {
      order_id: orderId,
      signature,
      status,
    } = payload;

    if (!orderId || !status || !signature) {
      return res.redirect(303,
        buildRedirectUrl(paymentResultRedirectBase, {
          result: 'FAILED',
          paymentStatus: 'FAILED',
          bankStatus: 'INVALID_PAYLOAD',
          reason: 'invalid_verify_payload',
          orderId,
        })
      );
    }

    const result = await verifyPaymentAndGrantAccess({
      orderId,
      callbackPayload: payload,
    });

    return res.redirect(303,
      buildRedirectUrl(paymentResultRedirectBase, {
        result: result?.status || 'PENDING',
        paymentStatus: result?.status || 'PENDING',
        bankStatus: result?.bankStatus,
        statusId: result?.statusId,
        reason: result?.reason,
        orderId,
      })
    );
  } catch (error) {
    logger.error('Error in verifyPaymentHandler:', error);
    const payload = { ...req.body, ...req.query };
    const orderId = payload?.order_id;

    return res.redirect(303,
      buildRedirectUrl(paymentResultRedirectBase, {
        result: 'FAILED',
        paymentStatus: 'FAILED',
        bankStatus: 'VERIFY_EXCEPTION',
        reason: 'payment_verify_error',
        orderId,
      })
    );
  }
};

const refundPaymentHandler = async (req, res) => {
  try {
    const { order_id: orderId, amount, unique_request_id: uniqueRequestId } = req.body;

    const refund = await refundPayment({
      orderId,
      amount,
      uniqueRequestId,
    });

    return sendSuccess(res, refund, 200, 'Refund processed successfully');
  } catch (error) {
    logger.error('Error in refundPaymentHandler:', error);
    const message = error?.message || error?.error?.description || 'Refund failed';

    if (message.includes('Invalid orderId')) {
      return sendError(res, 404, 'Invalid orderId', 'INVALID_ORDER_ID');
    }

    if (message.includes('Only successful orders')) {
      return sendError(res, 400, message, 'INVALID_ORDER_STATUS');
    }

    if (message.includes('Refund amount')) {
      return sendError(res, 400, message, 'INVALID_REFUND_AMOUNT');
    }

    const statusCode = error?.statusCode || 500;
    return sendError(res, statusCode, message, 'REFUND_ERROR');
  }
};

const paymentStatusHandler = async (req, res) => {
  try {
    const { orderId } = req.params;
    const shouldSync = String(req.query.sync || 'false').toLowerCase() === 'true';
    const userId = req.user?.userId;
    const roleName = req.user?.role?.name || req.user?.role;
    const isStudent = String(roleName || '').toUpperCase() === 'STUDENT';

    const order = shouldSync
      ? await getOrderPaymentStatusWithGatewaySync({
          orderId,
          userId: isStudent ? userId : null,
        })
      : await getOrderPaymentStatus({
          orderId,
          userId: isStudent ? userId : null,
        });

    return sendSuccess(res, order, 200, 'Payment status fetched successfully');
  } catch (error) {
    logger.error('Error in paymentStatusHandler:', error);

    if ((error?.message || '').includes('Order not found')) {
      return sendError(res, 404, 'Order not found', 'ORDER_NOT_FOUND');
    }

    return sendError(res, 500, 'Failed to fetch payment status', 'PAYMENT_STATUS_ERROR');
  }
};

const studentOrdersDashboardHandler = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const result = await getStudentOrdersDashboard({
      userId,
      page: req.query.page,
      limit: req.query.limit,
      status: req.query.status,
    });

    return sendSuccess(res, result, 200, 'Student order dashboard fetched successfully');
  } catch (error) {
    logger.error('Error in studentOrdersDashboardHandler:', error);
    return sendError(res, 500, 'Failed to fetch student dashboard orders', 'STUDENT_ORDERS_ERROR');
  }
};

const receiptByOrderHandler = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const roleName = req.user?.role?.name || req.user?.role;
    const permissions = Array.isArray(req.user?.role?.permissions)
      ? req.user.role.permissions
      : [];

    const canViewAll =
      String(roleName || '').toUpperCase() !== 'STUDENT' ||
      permissions.includes('DOWNLOAD_RECEIPTS') ||
      permissions.includes('VIEW_PAYMENTS');

    const receipt = await getReceiptByOrderId({
      orderId: req.params.orderId,
      requesterUserId: userId,
      canViewAll,
    });

    return sendSuccess(res, receipt, 200, 'Receipt fetched successfully');
  } catch (error) {
    logger.error('Error in receiptByOrderHandler:', error);

    if ((error?.message || '').includes('Order not found')) {
      return sendError(res, 404, 'Order not found', 'ORDER_NOT_FOUND');
    }

    return sendError(res, 500, 'Failed to fetch receipt', 'RECEIPT_ERROR');
  }
};

const adminOrdersHandler = async (req, res) => {
  try {
    const result = await getOrdersForAdmin({
      page: req.query.page,
      limit: req.query.limit,
      status: req.query.status,
      fromDate: req.query.fromDate,
      toDate: req.query.toDate,
      search: req.query.search,
      sortBy: req.query.sortBy,
      order: req.query.order,
    });

    return sendSuccess(res, result, 200, 'Orders fetched successfully');
  } catch (error) {
    logger.error('Error in adminOrdersHandler:', error);
    return sendError(res, 500, 'Failed to fetch orders', 'ADMIN_ORDERS_ERROR');
  }
};

const adminPaymentsSummaryHandler = async (req, res) => {
  try {
    const summary = await getAdminPaymentSummary({
      fromDate: req.query.fromDate,
      toDate: req.query.toDate,
    });

    return sendSuccess(res, summary, 200, 'Payment summary fetched successfully');
  } catch (error) {
    logger.error('Error in adminPaymentsSummaryHandler:', error);
    return sendError(res, 500, 'Failed to fetch payment summary', 'PAYMENT_SUMMARY_ERROR');
  }
};

/**
 * Export payments (example) - returns list of payments
 */
const exportPaymentsHandler = async (req, res) => {
  try {
    const payments = await getPaymentsForExport({
      ...req.query,
      userId: req.query.userId || req.query.studentId,
    });

    // Log admin action - handled by audit middleware attached to route

    sendSuccess(res, payments, 200, 'Payments exported successfully');
  } catch (error) {
    logger.error('Error in exportPaymentsHandler:', error);
    sendError(res, 500, 'Failed to export payments', 'EXPORT_PAYMENTS_ERROR');
  }
};

export {
  createPaymentHandler,
  verifyPaymentHandler,
  refundPaymentHandler,
  paymentStatusHandler,
  studentOrdersDashboardHandler,
  receiptByOrderHandler,
  adminOrdersHandler,
  adminPaymentsSummaryHandler,
  exportPaymentsHandler,
};
