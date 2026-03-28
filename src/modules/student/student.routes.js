import express from 'express';
import { getStudentEnrollmentsHandler } from '../enrollment/enrollment.controller.js';
import {
  getCourseAccessStateHandler,
  getLearningStateHandler,
  getStudentDashboardHandler,
} from './student.controller.js';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { roleMiddleware } from '../../middlewares/role.middleware.js';
import { validateRequest } from '../../middlewares/validate.middleware.js';
import { getEnrollmentsSchema } from '../enrollment/enrollment.validation.js';

const router = express.Router();

/**
 * GET /api/student/enrollments
 */
router.get(
  '/dashboard',
  authMiddleware,
  roleMiddleware('student'),
  getStudentDashboardHandler
);

/**
 * GET /api/student/courses/:courseId/learning-state
 */
router.get(
  '/courses/:courseId/learning-state',
  authMiddleware,
  roleMiddleware('student'),
  getLearningStateHandler
);

/**
 * GET /api/student/courses/:courseId/access-state
 * Frontend CTA/API state for Buy Now vs Start Learning vs Resume
 */
router.get(
  '/courses/:courseId/access-state',
  authMiddleware,
  roleMiddleware('student'),
  getCourseAccessStateHandler
);

/**
 * GET /api/student/enrollments
 */
router.get(
  '/enrollments',
  authMiddleware,
  roleMiddleware('student'),
  validateRequest(getEnrollmentsSchema, 'query'),
  getStudentEnrollmentsHandler
);

export default router;
