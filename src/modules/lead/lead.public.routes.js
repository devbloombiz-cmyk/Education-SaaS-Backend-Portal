import express from 'express';
import { createPublicLeadHandler } from './lead.controller.js';
import { validateRequest } from '../../middlewares/validate.middleware.js';
import { createPublicLeadSchema } from './lead.validation.js';

const router = express.Router();

router.post(
  '/',
  validateRequest(createPublicLeadSchema, 'body'),
  createPublicLeadHandler
);

export default router;
