import express from 'express';
import {
  createCourseHandler,
  getCoursesHandler,
  getCourseByIdHandler,
  getCourseBySlugHandler,
  getAdminCoursesHandler,
  getAdminCourseContentHandler,
  getPublicCourseContentHandler,
  updateCourseHandler,
  deleteCourseHandler,
} from './course.controller.js';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { roleMiddleware } from '../../middlewares/role.middleware.js';
import { authorize } from '../../middlewares/authorize.middleware.js';
import PERMISSIONS from '../role/permission.constants.js';
import { audit } from '../../middlewares/audit.middleware.js';
import { validateRequest } from '../../middlewares/validate.middleware.js';
import {
  createCourseSchema,
  updateCourseSchema,
  getCoursesSchema,
} from './course.validation.js';

const router = express.Router();

/**
 * Public Endpoints - No authentication required
 */

/**
 * GET /api/courses
 * Get all published courses with filters and pagination
 */
router.get(
  '/',
  validateRequest(getCoursesSchema, 'query'),
  getCoursesHandler
);

/**
 * GET /api/courses/slug/:slug
 * Get course by slug (SEO friendly)
 */
router.get('/slug/:slug', getCourseBySlugHandler);

/**
 * GET /api/courses/admin/my-courses
 * Get admin's courses
 */
router.get(
  '/admin/my-courses',
  authMiddleware,
  roleMiddleware('admin'),
  getAdminCoursesHandler
);

/**
 * GET /api/courses/:courseId/public-content
 * Get course content (sections + videos) for public/student
 */
router.get('/:courseId/public-content', getPublicCourseContentHandler);

/**
 * GET /api/courses/:courseId/content
 * Get course content (sections + videos) for admin
 */
router.get(
  '/:courseId/content',
  authMiddleware,
  roleMiddleware('admin'),
  getAdminCourseContentHandler
);

/**
 * GET /api/courses/:courseId
 * Get single course by ID
 */
router.get('/:courseId', getCourseByIdHandler);

/**
 * Admin Endpoints - Require authentication and admin role
 */

/**
 * POST /api/courses
 * Create new course (Admin only)
 */
router.post(
  '/',
  authMiddleware,
  roleMiddleware('admin'),
  validateRequest(createCourseSchema, 'body'),
  createCourseHandler
);

/**
 * PUT /api/courses/:courseId
 * Update course (Admin only)
 */
router.put(
  '/:courseId',
  authMiddleware,
  roleMiddleware('admin'),
  validateRequest(updateCourseSchema, 'body'),
  updateCourseHandler
);

/**
 * DELETE /api/courses/:courseId
 * Delete course (Admin only)
 */
router.delete(
  '/:courseId',
  authMiddleware,
  roleMiddleware('admin'),
  authorize(PERMISSIONS.MANAGE_COURSES),
  audit('DELETE_COURSE', 'Course'),
  deleteCourseHandler
);

export default router;
