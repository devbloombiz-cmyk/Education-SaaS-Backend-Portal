import express from 'express';
import {
  updateProgressHandler,
  updateProgressByCourseHandler,
  getVideoProgressHandler,
  getEnrollmentProgressHandler,
  getCourseProgressHandler,
  checkVideoAccessHandler,
  checkVideoAccessByCourseHandler,
  getCourseProgressSummaryHandler,
} from './progress.controller.js';

import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { roleMiddleware } from '../../middlewares/role.middleware.js';
import { authorize } from '../../middlewares/authorize.middleware.js';
import { validateRequest } from '../../middlewares/validate.middleware.js';

import PERMISSIONS from '../role/permission.constants.js';

import {
  updateProgressSchema,
  updateProgressByCourseSchema,
  getCourseProgressParamsSchema,
  getProgressSchema,
} from './progress.validation.js';

const router = express.Router();

/**
 * Student Endpoints
 */

/**
 * PUT /api/progress
 * Update video watch progress
 * Called from frontend as student watches video
 */
router.put(
  '/',
  authMiddleware,
  roleMiddleware('student'),
  validateRequest(updateProgressSchema, 'body'),
  updateProgressHandler
);

/**
 * POST /api/progress/update
 * Update progress by course + video (simplified)
 */
router.post(
  '/update',
  authMiddleware,
  roleMiddleware('student'),
  validateRequest(updateProgressByCourseSchema, 'body'),
  updateProgressByCourseHandler
);

/**
 * GET /api/progress/course/:courseId/video/:videoId/access
 * Check if student can watch video by course context
 */
router.get(
  '/course/:courseId/video/:videoId/access',
  authMiddleware,
  roleMiddleware('student'),
  checkVideoAccessByCourseHandler
);

/**
 * GET /api/progress/:courseId
 * Get course progress for student
 */
router.get(
  '/:courseId',
  authMiddleware,
  roleMiddleware('student'),
  validateRequest(getCourseProgressParamsSchema, 'params'),
  getCourseProgressHandler
);

/**
 * GET /api/progress/enrollment/:enrollmentId
 * Get all progress for an enrollment
 */
router.get(
  '/enrollment/:enrollmentId',
  authMiddleware,
  roleMiddleware('student'),
  validateRequest(getProgressSchema, 'query'),
  getEnrollmentProgressHandler
);

/**
 * GET /api/progress/enrollment/:enrollmentId/video/:videoId
 * Get progress for specific video
 */
router.get(
  '/enrollment/:enrollmentId/video/:videoId',
  authMiddleware,
  roleMiddleware('student'),
  getVideoProgressHandler
);

/**
 * GET /api/progress/enrollment/:enrollmentId/video/:videoId/access
 * Check if student can watch video (sequential access control)
 */
router.get(
  '/enrollment/:enrollmentId/video/:videoId/access',
  authMiddleware,
  roleMiddleware('student'),
  checkVideoAccessHandler
);

/**
 * Admin Endpoints
 */

/**
 * GET /api/progress/course/:courseId/summary
 * Get course progress summary (Admin only)
 */
router.get(
  '/course/:courseId/summary',
  authMiddleware,
  authorize(PERMISSIONS.VIEW_ANALYTICS),
  getCourseProgressSummaryHandler
);

export default router;