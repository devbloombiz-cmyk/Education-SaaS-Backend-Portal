import { sendError, sendSuccess } from '../../utils/response.js';
import {
  getOrCreateResumePlans,
  createPublicResumeRequest,
  initiateResumePayment,
  verifyResumePaymentAndSync,
  getResumePaymentStatus,
  getAdminResumeRequests,
  getResumeRequestById,
  updateResumeRequest,
  updateResumePlans,
} from './resume.service.js';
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

const resumePaymentResultRedirectBase =
  env.RESUME_PAYMENT_RESULT_REDIRECT_URL ||
  env.PAYMENT_RESULT_REDIRECT_URL ||
  `${env.BASE_URL}/resume-payment-result`;

const getPublicResumePlansHandler = async (req, res) => {
  try {
    const plans = await getOrCreateResumePlans();
    sendSuccess(res, plans, 200, 'Resume plans retrieved successfully');
  } catch (error) {
    logger.error('Error in getPublicResumePlansHandler:', error);
    sendError(res, 500, 'Failed to fetch resume plans', 'GET_RESUME_PLANS_ERROR');
  }
};

const createPublicResumeRequestHandler = async (req, res) => {
  try {
    const request = await createPublicResumeRequest(req.body, req.file || null);

    sendSuccess(
      res,
      {
        requestId: request._id,
        paymentStatus: request.paymentStatus,
        orderStatus: request.orderStatus,
      },
      201,
      'Resume request submitted successfully.'
    );
  } catch (error) {
    logger.error('Error in createPublicResumeRequestHandler:', error);

    if (error.message?.includes('not configured') || error.message?.includes('Invalid plan')) {
      return sendError(res, 400, error.message, 'RESUME_PLAN_SELECTION_INVALID');
    }

    sendError(res, 500, 'Failed to submit resume request', 'CREATE_RESUME_REQUEST_ERROR');
  }
};

const createResumePaymentHandler = async (req, res) => {
  try {
    const result = await initiateResumePayment({ requestId: req.body.requestId });
    sendSuccess(res, result, 200, 'Resume payment initiated successfully');
  } catch (error) {
    logger.error('Error in createResumePaymentHandler:', error);

    if (error.message?.includes('not found')) {
      return sendError(res, 404, 'Resume request not found', 'RESUME_REQUEST_NOT_FOUND');
    }

    if (error.message?.includes('already paid')) {
      return sendError(res, 409, 'Resume request already paid', 'RESUME_ALREADY_PAID');
    }

    if (error.message?.includes('Cancelled request')) {
      return sendError(res, 400, error.message, 'RESUME_REQUEST_CANCELLED');
    }

    sendError(res, 500, 'Failed to initiate resume payment', 'RESUME_PAYMENT_INIT_ERROR');
  }
};

const verifyResumePaymentHandler = async (req, res) => {
  try {
    const payload = { ...req.body, ...req.query };
    const orderId = payload?.order_id;

    if (!orderId) {
      return res.redirect(
        303,
        buildRedirectUrl(resumePaymentResultRedirectBase, {
          result: 'FAILED',
          paymentStatus: 'FAILED',
          reason: 'invalid_order_id',
          orderId,
        })
      );
    }

    const result = await verifyResumePaymentAndSync({
      orderId,
      callbackPayload: payload,
    });

    return res.redirect(
      303,
      buildRedirectUrl(resumePaymentResultRedirectBase, {
        result: result?.status || 'PENDING',
        paymentStatus: result?.status || 'PENDING',
        bankStatus: result?.bankStatus,
        orderId,
        requestId: result?.requestId,
      })
    );
  } catch (error) {
    logger.error('Error in verifyResumePaymentHandler:', error);
    const payload = { ...req.body, ...req.query };
    const orderId = payload?.order_id;

    return res.redirect(
      303,
      buildRedirectUrl(resumePaymentResultRedirectBase, {
        result: 'FAILED',
        paymentStatus: 'FAILED',
        bankStatus: 'VERIFY_EXCEPTION',
        reason: 'resume_payment_verify_error',
        orderId,
      })
    );
  }
};

const getResumePaymentStatusHandler = async (req, res) => {
  try {
    const result = await getResumePaymentStatus({ orderId: req.params.orderId });
    sendSuccess(res, result, 200, 'Resume payment status fetched successfully');
  } catch (error) {
    logger.error('Error in getResumePaymentStatusHandler:', error);

    if (error.message?.includes('not found')) {
      return sendError(res, 404, 'Resume payment order not found', 'RESUME_PAYMENT_ORDER_NOT_FOUND');
    }

    sendError(res, 500, 'Failed to fetch resume payment status', 'RESUME_PAYMENT_STATUS_ERROR');
  }
};

const getAdminResumePlansHandler = async (req, res) => {
  try {
    const plans = await getOrCreateResumePlans();
    sendSuccess(res, plans, 200, 'Resume plans retrieved successfully');
  } catch (error) {
    logger.error('Error in getAdminResumePlansHandler:', error);
    sendError(res, 500, 'Failed to fetch resume plans', 'GET_RESUME_PLANS_ERROR');
  }
};

const updateAdminResumePlansHandler = async (req, res) => {
  try {
    const actorId = req.user.userId;
    const plans = await updateResumePlans(req.body.plans, actorId);
    sendSuccess(res, plans, 200, 'Resume plans updated successfully');
  } catch (error) {
    logger.error('Error in updateAdminResumePlansHandler:', error);
    sendError(res, 500, 'Failed to update resume plans', 'UPDATE_RESUME_PLANS_ERROR');
  }
};

const getAdminResumeRequestsHandler = async (req, res) => {
  try {
    const { page, limit, ...filters } = req.query;
    const result = await getAdminResumeRequests(filters, parseInt(page, 10), parseInt(limit, 10));
    sendSuccess(res, result, 200, 'Resume requests retrieved successfully');
  } catch (error) {
    logger.error('Error in getAdminResumeRequestsHandler:', error);
    sendError(res, 500, 'Failed to fetch resume requests', 'GET_RESUME_REQUESTS_ERROR');
  }
};

const getAdminResumeRequestByIdHandler = async (req, res) => {
  try {
    const request = await getResumeRequestById(req.params.id);
    sendSuccess(res, request, 200, 'Resume request retrieved successfully');
  } catch (error) {
    logger.error('Error in getAdminResumeRequestByIdHandler:', error);

    if (error.message?.includes('not found')) {
      return sendError(res, 404, 'Resume request not found', 'RESUME_REQUEST_NOT_FOUND');
    }

    sendError(res, 500, 'Failed to fetch resume request', 'GET_RESUME_REQUEST_ERROR');
  }
};

const updateAdminResumeRequestHandler = async (req, res) => {
  try {
    const actorId = req.user.userId;
    const request = await updateResumeRequest(req.params.id, req.body, actorId);
    sendSuccess(res, request, 200, 'Resume request updated successfully');
  } catch (error) {
    logger.error('Error in updateAdminResumeRequestHandler:', error);

    if (error.message?.includes('not found')) {
      return sendError(res, 404, 'Resume request not found', 'RESUME_REQUEST_NOT_FOUND');
    }

    sendError(res, 500, 'Failed to update resume request', 'UPDATE_RESUME_REQUEST_ERROR');
  }
};

export {
  getPublicResumePlansHandler,
  createPublicResumeRequestHandler,
  createResumePaymentHandler,
  verifyResumePaymentHandler,
  getResumePaymentStatusHandler,
  getAdminResumePlansHandler,
  updateAdminResumePlansHandler,
  getAdminResumeRequestsHandler,
  getAdminResumeRequestByIdHandler,
  updateAdminResumeRequestHandler,
};
