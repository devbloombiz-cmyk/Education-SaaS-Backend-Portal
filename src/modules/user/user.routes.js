import express from 'express';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { validateRequest } from '../../middlewares/validate.middleware.js';
import { completeProfileSchema } from './user.validation.js';
import { completeProfileHandler } from './user.controller.js';

const router = express.Router();

router.post(
  '/complete-profile',
  authMiddleware,
  validateRequest(completeProfileSchema, 'body'),
  completeProfileHandler
);

export default router;
