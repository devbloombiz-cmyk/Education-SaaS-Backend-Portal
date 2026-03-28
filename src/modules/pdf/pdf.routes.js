import express from 'express';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { roleMiddleware } from '../../middlewares/role.middleware.js';
import { validateRequest } from '../../middlewares/validate.middleware.js';
import { getCertificateParamsSchema } from '../certificate/certificate.validation.js';
import { downloadInvoiceHandler } from '../invoice/invoice.controller.js';
import { downloadCertificateHandler } from '../certificate/certificate.controller.js';

const router = express.Router();

// Contract routes expected by frontend and integrations.
router.get(
  '/invoice/:id',
  authMiddleware,
  roleMiddleware('student'),
  (req, res, next) => {
    req.params.orderId = req.params.id;
    next();
  },
  downloadInvoiceHandler
);

router.get(
  '/certificate/:id',
  authMiddleware,
  roleMiddleware('student'),
  (req, res, next) => {
    req.params.courseId = req.params.id;
    next();
  },
  validateRequest(getCertificateParamsSchema, 'params'),
  downloadCertificateHandler
);

export default router;
