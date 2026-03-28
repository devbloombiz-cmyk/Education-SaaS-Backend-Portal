import express from 'express';
import { checkCompletionHandler } from './completion.controller.js';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { roleMiddleware } from '../../middlewares/role.middleware.js';

const router = express.Router();

/**
 * GET /api/completion/check/:courseId
 */
router.get(
  '/check/:courseId',
  authMiddleware,
  roleMiddleware('student'),
  checkCompletionHandler
);

export default router;
