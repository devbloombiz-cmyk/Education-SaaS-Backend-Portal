import express from 'express';
import {
  createSectionHandler,
  getSectionsByCourseHandler,
  getPublicSectionsByCourseHandler,
  updateSectionHandler,
  deleteSectionHandler,
} from './section.controller.js';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { roleMiddleware } from '../../middlewares/role.middleware.js';
import { validateRequest } from '../../middlewares/validate.middleware.js';
import { createSectionSchema, updateSectionSchema } from './section.validation.js';

const router = express.Router();

/**
 * Public Endpoints
 */

router.get('/public/course/:courseId', getPublicSectionsByCourseHandler);

/**
 * Admin Endpoints
 */

router.post(
  '/',
  authMiddleware,
  roleMiddleware('admin'),
  validateRequest(createSectionSchema, 'body'),
  createSectionHandler
);

router.get(
  '/course/:courseId',
  authMiddleware,
  roleMiddleware('admin'),
  getSectionsByCourseHandler
);

router.put(
  '/:sectionId',
  authMiddleware,
  roleMiddleware('admin'),
  validateRequest(updateSectionSchema, 'body'),
  updateSectionHandler
);

router.delete(
  '/:sectionId',
  authMiddleware,
  roleMiddleware('admin'),
  deleteSectionHandler
);

export default router;
