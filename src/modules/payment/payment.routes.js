import express from 'express';
import {
  createPaymentHandler,
  verifyPaymentHandler,
  refundPaymentHandler,
  paymentStatusHandler,
  studentOrdersDashboardHandler,
  receiptByOrderHandler,
  adminOrdersHandler,
  adminPaymentsSummaryHandler,
  exportPaymentsHandler,
} from './payment.controller.js';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { roleMiddleware } from '../../middlewares/role.middleware.js';
import { authorize } from '../../middlewares/authorize.middleware.js';
import PERMISSIONS from '../role/permission.constants.js';
import { validateRequest } from '../../middlewares/validate.middleware.js';
import { audit } from '../../middlewares/audit.middleware.js';
import {
  createPaymentSchema,
  verifyPaymentSchema,
  refundPaymentSchema,
  paymentStatusParamsSchema,
  paymentStatusQuerySchema,
  studentOrdersQuerySchema,
  receiptParamsSchema,
  adminOrdersQuerySchema,
  adminSummaryQuerySchema,
} from './payment.validation.js';

const router = express.Router();

/**
 * POST /api/payment/create
 */
router.post(
  '/create',
  authMiddleware,
  roleMiddleware('student'),
  validateRequest(createPaymentSchema, 'body'),
  createPaymentHandler
);

/**
 * POST /api/payment/verify
 */
router.post(
  '/verify',
  validateRequest(verifyPaymentSchema, 'body'),
  verifyPaymentHandler
);

/**
 * POST /api/payment/refund
 */
router.post(
  '/refund',
  authMiddleware,
  authorize(PERMISSIONS.VIEW_PAYMENTS),
  validateRequest(refundPaymentSchema, 'body'),
  audit('REFUND_PAYMENT', 'Order'),
  refundPaymentHandler
);

/**
 * GET /api/payment/status/:orderId
 */
router.get(
  '/status/:orderId',
  authMiddleware,
  validateRequest(paymentStatusParamsSchema, 'params'),
  validateRequest(paymentStatusQuerySchema, 'query'),
  paymentStatusHandler
);

/**
 * GET /api/payment/my-orders
 * Student dashboard payment + enrollment + progress snapshot
 */
router.get(
  '/my-orders',
  authMiddleware,
  roleMiddleware('student'),
  validateRequest(studentOrdersQuerySchema, 'query'),
  studentOrdersDashboardHandler
);

/**
 * GET /api/payment/receipt/:orderId
 * Student can fetch own receipt, admin/accountant can fetch any
 */
router.get(
  '/receipt/:orderId',
  authMiddleware,
  validateRequest(receiptParamsSchema, 'params'),
  receiptByOrderHandler
);

/**
 * GET /api/payment/admin/orders
 * Central payment monitor for admin/accountant
 */
router.get(
  '/admin/orders',
  authMiddleware,
  authorize(PERMISSIONS.VIEW_PAYMENTS),
  validateRequest(adminOrdersQuerySchema, 'query'),
  adminOrdersHandler
);

/**
 * GET /api/payment/admin/summary
 * Revenue + status count summary
 */
router.get(
  '/admin/summary',
  authMiddleware,
  authorize(PERMISSIONS.VIEW_PAYMENTS),
  validateRequest(adminSummaryQuerySchema, 'query'),
  adminPaymentsSummaryHandler
);

/**
 * GET /api/payment/export
 * Export payments (Accountant + allowed roles)
 */
router.get(
  '/export',
  authMiddleware,
  authorize(PERMISSIONS.VIEW_PAYMENTS),
  exportPaymentsHandler
);

export default router;
