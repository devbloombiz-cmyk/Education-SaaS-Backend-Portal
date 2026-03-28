import express from 'express';
import {
  generateCertificateHandler,
  getCertificateHandler,
  downloadCertificateHandler,
} from './certificate.controller.js';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { roleMiddleware } from '../../middlewares/role.middleware.js';
import { validateRequest } from '../../middlewares/validate.middleware.js';
import { generateCertificateSchema, getCertificateParamsSchema } from './certificate.validation.js';

const router = express.Router();

/**
 * POST /api/certificate/generate
 */
router.post(
  '/generate',
  authMiddleware,
  roleMiddleware('student'),
  validateRequest(generateCertificateSchema, 'body'),
  generateCertificateHandler
);

/**
 * GET /api/certificate/:courseId/download
 */
router.get(
  '/:courseId/download',
  authMiddleware,
  roleMiddleware('student'),
  validateRequest(getCertificateParamsSchema, 'params'),
  downloadCertificateHandler
);

/**
 * GET /api/certificate/:courseId
 */
router.get(
  '/:courseId',
  authMiddleware,
  roleMiddleware('student'),
  validateRequest(getCertificateParamsSchema, 'params'),
  getCertificateHandler
);

export default router;
