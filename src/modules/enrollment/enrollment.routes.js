import express from 'express';
import {
  enrollStudentHandler,
  getStudentEnrollmentsHandler,
  getCourseEnrollmentsHandler,
  getEnrollmentByIdHandler,
  checkCourseAccessHandler,
  updateEnrollmentStatusHandler,
} from './enrollment.controller.js';

import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { roleMiddleware } from '../../middlewares/role.middleware.js';
import { authorize } from '../../middlewares/authorize.middleware.js';
import { validateRequest } from '../../middlewares/validate.middleware.js';

import PERMISSIONS from '../role/permission.constants.js';

import {
  enrollCourseSchema,
  getEnrollmentsSchema,
  updateEnrollmentStatusSchema,
} from './enrollment.validation.js';

const router = express.Router();

/**
 * Student Endpoints
 */

/**
 * POST /api/enrollments
 * Enroll in a course (Protected - called after payment)
 */
router.post(
  '/',
  authMiddleware,
  roleMiddleware('student'),
  validateRequest(enrollCourseSchema, 'body'),
  enrollStudentHandler
);

/**
 * GET /api/enrollments
 * Get student's enrollments
 */
router.get(
  '/',
  authMiddleware,
  roleMiddleware('student'),
  validateRequest(getEnrollmentsSchema, 'query'),
  getStudentEnrollmentsHandler
);

/**
 * GET /api/enrollments/:enrollmentId
 * Get single enrollment details
 */
router.get(
  '/:enrollmentId',
  authMiddleware,
  roleMiddleware('student'),
  getEnrollmentByIdHandler
);

/**
 * GET /api/enrollments/:courseId/access
 * Check if student has access to course
 */
router.get(
  '/:courseId/access',
  authMiddleware,
  roleMiddleware('student'),
  checkCourseAccessHandler
);

/**
 * PATCH /api/enrollments/:enrollmentId/status
 * Update enrollment status (pause, resume, etc.)
 */
router.patch(
  '/:enrollmentId/status',
  authMiddleware,
  roleMiddleware('student'),
  validateRequest(updateEnrollmentStatusSchema, 'body'),
  updateEnrollmentStatusHandler
);

/**
 * Admin Endpoints
 */

/**
 * GET /api/enrollments/course/:courseId/enrollments
 * Get all enrollments for a course (Admin only)
 */
router.get(
  '/course/:courseId/enrollments',
  authMiddleware,
  authorize(PERMISSIONS.VIEW_ENROLLMENTS),
  getCourseEnrollmentsHandler
);

export default router;