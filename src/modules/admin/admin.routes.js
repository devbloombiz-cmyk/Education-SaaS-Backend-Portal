import express from 'express';
import {
  getAdminOverviewHandler,
  getAdminCoursesHandler,
  createAdminHandler,
  listAdminsHandler,
  listStudentsHandler,
  disableAdminHandler,
} from './admin.controller.js';
import {
  getStudent360Handler,
  getCourseStudentsHandler,
} from '../student/student.controller.js';
import {
  requestAdminOTP,
  verifyAdminOTP,
} from '../auth/auth.controller.js';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { authorize } from '../../middlewares/authorize.middleware.js';
import PERMISSIONS from '../role/permission.constants.js';
import { audit } from '../../middlewares/audit.middleware.js';
import { validateRequest } from '../../middlewares/validate.middleware.js';
import { otpRateLimiter } from '../../middlewares/rateLimit.middleware.js';
import {
  adminRequestOTPSchema,
  adminVerifyOTPSchema,
} from '../auth/auth.validation.js';
import {
  createAdminUserSchema,
  disableAdminSchema,
} from './admin.validation.js';

const router = express.Router();

router.post(
  '/request-otp',
  otpRateLimiter,
  validateRequest(adminRequestOTPSchema, 'body'),
  requestAdminOTP
);

router.post(
  '/verify-otp',
  otpRateLimiter,
  validateRequest(adminVerifyOTPSchema, 'body'),
  verifyAdminOTP
);

/**
 * GET /api/admin/overview
 * Admin dashboard overview
 */
router.get(
  '/overview',
  authMiddleware,
  authorize(PERMISSIONS.VIEW_ANALYTICS),
  getAdminOverviewHandler
);

/**
 * GET /api/admin/courses
 * Admin courses with filters
 */
router.get(
  '/courses',
  authMiddleware,
  authorize(PERMISSIONS.MANAGE_COURSES),
  getAdminCoursesHandler
);

/**
 * POST /api/admin/create
 * Create a sub-admin (Only for users with MANAGE_USERS permission)
 */
router.post(
  '/users',
  authMiddleware,
  authorize(PERMISSIONS.MANAGE_USERS),
  validateRequest(createAdminUserSchema, 'body'),
  audit('CREATE_ADMIN', 'User'),
  createAdminHandler
);

router.post(
  '/create',
  authMiddleware,
  authorize(PERMISSIONS.MANAGE_USERS),
  validateRequest(createAdminUserSchema, 'body'),
  audit('CREATE_ADMIN', 'User'),
  createAdminHandler
);

/**
 * GET /api/admin/list
 * List all admin users
 */
router.get(
  '/list',
  authMiddleware,
  authorize(PERMISSIONS.MANAGE_USERS),
  listAdminsHandler
);

/**
 * GET /api/admin/students
 * List all student users
 */
router.get(
  '/students',
  authMiddleware,
  authorize(PERMISSIONS.MANAGE_USERS),
  listStudentsHandler
);

router.get(
  '/students/:studentId/360',
  authMiddleware,
  authorize(PERMISSIONS.VIEW_ENROLLMENTS),
  getStudent360Handler
);

router.get(
  '/courses/:courseId/students',
  authMiddleware,
  authorize(PERMISSIONS.VIEW_ENROLLMENTS),
  getCourseStudentsHandler
);

/**
 * PATCH /api/admin/:id/disable
 * Soft-disable an admin
 */
router.patch(
  '/:id/disable',
  authMiddleware,
  authorize(PERMISSIONS.MANAGE_USERS),
  validateRequest(disableAdminSchema, 'body'),
  audit('DISABLE_ADMIN', 'User'),
  disableAdminHandler
);

export default router;
