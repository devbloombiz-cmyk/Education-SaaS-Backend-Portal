import express from 'express';
import multer from 'multer';
import {
  getPublicResumePlansHandler,
  createPublicResumeRequestHandler,
  createResumePaymentHandler,
  verifyResumePaymentHandler,
  getResumePaymentStatusHandler,
} from './resume.controller.js';
import { validateRequest } from '../../middlewares/validate.middleware.js';
import {
  createPublicResumeRequestSchema,
  createResumePaymentSchema,
  resumePaymentStatusParamSchema,
} from './resume.validation.js';

const router = express.Router();

const upload = multer({
  dest: 'tmp/uploads/',
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    const allowedMimeTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];

    if (allowedMimeTypes.includes(String(file?.mimetype || '').toLowerCase())) {
      cb(null, true);
      return;
    }

    cb(new Error('Only PDF, DOC, and DOCX files are allowed'));
  },
});

router.get('/plans', getPublicResumePlansHandler);

router.post(
  '/pro-request',
  upload.single('existingBiodata'),
  validateRequest(createPublicResumeRequestSchema, 'body'),
  createPublicResumeRequestHandler
);

router.post('/payment/create', validateRequest(createResumePaymentSchema, 'body'), createResumePaymentHandler);
router.post('/payment/verify', verifyResumePaymentHandler);
router.get(
  '/payment/status/:orderId',
  validateRequest(resumePaymentStatusParamSchema, 'params'),
  getResumePaymentStatusHandler
);

export default router;
