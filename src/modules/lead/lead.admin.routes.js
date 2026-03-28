import express from 'express';
import {
  createAdminLeadHandler,
  getAdminLeadsHandler,
  getLeadByIdHandler,
  updateLeadStatusHandler,
  updateLeadNotesHandler,
  assignLeadHandler,
  convertLeadHandler,
} from './lead.controller.js';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { authorize } from '../../middlewares/authorize.middleware.js';
import PERMISSIONS from '../role/permission.constants.js';
import { validateRequest } from '../../middlewares/validate.middleware.js';
import {
  createAdminLeadSchema,
  leadIdParamSchema,
  getAdminLeadsQuerySchema,
  updateLeadStatusSchema,
  updateLeadNotesSchema,
  assignLeadSchema,
  convertLeadSchema,
} from './lead.validation.js';

const router = express.Router();

router.use(authMiddleware, authorize(PERMISSIONS.MANAGE_LEADS));

router.get(
  '/',
  validateRequest(getAdminLeadsQuerySchema, 'query'),
  getAdminLeadsHandler
);

router.get(
  '/:id',
  validateRequest(leadIdParamSchema, 'params'),
  getLeadByIdHandler
);

router.post(
  '/',
  validateRequest(createAdminLeadSchema, 'body'),
  createAdminLeadHandler
);

router.patch(
  '/:id/status',
  validateRequest(leadIdParamSchema, 'params'),
  validateRequest(updateLeadStatusSchema, 'body'),
  updateLeadStatusHandler
);

router.patch(
  '/:id/notes',
  validateRequest(leadIdParamSchema, 'params'),
  validateRequest(updateLeadNotesSchema, 'body'),
  updateLeadNotesHandler
);

router.patch(
  '/:id/assign',
  validateRequest(leadIdParamSchema, 'params'),
  validateRequest(assignLeadSchema, 'body'),
  assignLeadHandler
);

router.post(
  '/:id/convert',
  validateRequest(leadIdParamSchema, 'params'),
  validateRequest(convertLeadSchema, 'body'),
  convertLeadHandler
);

export default router;
