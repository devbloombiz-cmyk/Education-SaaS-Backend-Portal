import express from 'express';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { authorize } from '../../middlewares/authorize.middleware.js';
import PERMISSIONS from '../role/permission.constants.js';
import { validateRequest } from '../../middlewares/validate.middleware.js';
import {
  getAdminResumePlansHandler,
  updateAdminResumePlansHandler,
  getAdminResumeRequestsHandler,
  getAdminResumeRequestByIdHandler,
  updateAdminResumeRequestHandler,
} from './resume.controller.js';
import {
  getAdminResumeRequestsQuerySchema,
  resumeRequestIdParamSchema,
  updateResumeRequestSchema,
  updateResumePlansSchema,
} from './resume.validation.js';

const router = express.Router();

router.use(authMiddleware, authorize(PERMISSIONS.MANAGE_RESUME_BUILDER));

router.get('/plans', getAdminResumePlansHandler);
router.put('/plans', validateRequest(updateResumePlansSchema, 'body'), updateAdminResumePlansHandler);

router.get('/', validateRequest(getAdminResumeRequestsQuerySchema, 'query'), getAdminResumeRequestsHandler);
router.get('/:id', validateRequest(resumeRequestIdParamSchema, 'params'), getAdminResumeRequestByIdHandler);
router.patch(
  '/:id',
  validateRequest(resumeRequestIdParamSchema, 'params'),
  validateRequest(updateResumeRequestSchema, 'body'),
  updateAdminResumeRequestHandler
);

export default router;
