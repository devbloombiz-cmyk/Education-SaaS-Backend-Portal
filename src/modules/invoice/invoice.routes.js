import express from 'express';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { roleMiddleware } from '../../middlewares/role.middleware.js';
import { downloadInvoiceHandler } from './invoice.controller.js';

const router = express.Router();

/**
 * GET /api/invoice/:orderId
 * Download invoice PDF for successful payment order
 */
router.get(
  '/:orderId',
  authMiddleware,
  roleMiddleware('student'),
  downloadInvoiceHandler
);

export default router;
