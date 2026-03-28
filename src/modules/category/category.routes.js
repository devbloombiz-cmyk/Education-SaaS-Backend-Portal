import express from 'express';
import {
  createCategoryHandler,
  getCategoriesTreeHandler,
  getAllCategoriesHandler,
  updateCategoryHandler,
  deleteCategoryHandler,
  getCoursesByCategoryHandler,
  getAdminCoursesByCategoryHandler,
} from './category.controller.js';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { roleMiddleware } from '../../middlewares/role.middleware.js';
import { validateRequest } from '../../middlewares/validate.middleware.js';
import {
  createCategorySchema,
  updateCategorySchema,
} from './category.validation.js';

const router = express.Router();

/**
 * Public
 */
router.get('/', getCategoriesTreeHandler);
router.get('/:categoryId/courses', getCoursesByCategoryHandler);

/**
 * Admin category courses
 */
router.get(
  '/admin/:categoryId/courses',
  authMiddleware,
  roleMiddleware('admin'),
  getAdminCoursesByCategoryHandler
);

/**
 * Admin
 */
router.get(
  '/admin/all',
  authMiddleware,
  roleMiddleware('admin'),
  getAllCategoriesHandler
);

router.post(
  '/',
  authMiddleware,
  roleMiddleware('admin'),
  validateRequest(createCategorySchema, 'body'),
  createCategoryHandler
);

router.put(
  '/:categoryId',
  authMiddleware,
  roleMiddleware('admin'),
  validateRequest(updateCategorySchema, 'body'),
  updateCategoryHandler
);

router.delete(
  '/:categoryId',
  authMiddleware,
  roleMiddleware('admin'),
  deleteCategoryHandler
);

export default router;
