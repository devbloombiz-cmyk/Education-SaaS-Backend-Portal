import express from 'express';
import {
  getPublicHeroCardsHandler,
  getAdminHeroCardsHandler,
  createHeroCardHandler,
  updateHeroCardHandler,
  deleteHeroCardHandler,
} from './hero.controller.js';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { roleMiddleware } from '../../middlewares/role.middleware.js';
import { validateRequest } from '../../middlewares/validate.middleware.js';
import {
  createHeroCardSchema,
  updateHeroCardSchema,
  heroCardParamSchema,
} from './hero.validation.js';

const router = express.Router();

router.get('/left-courses', getPublicHeroCardsHandler);

router.get(
  '/admin/left-courses',
  authMiddleware,
  roleMiddleware('SUPER_ADMIN'),
  getAdminHeroCardsHandler
);

router.post(
  '/admin/left-courses',
  authMiddleware,
  roleMiddleware('SUPER_ADMIN'),
  validateRequest(createHeroCardSchema, 'body'),
  createHeroCardHandler
);

router.put(
  '/admin/left-courses/:itemId',
  authMiddleware,
  roleMiddleware('SUPER_ADMIN'),
  validateRequest(heroCardParamSchema, 'params'),
  validateRequest(updateHeroCardSchema, 'body'),
  updateHeroCardHandler
);

router.delete(
  '/admin/left-courses/:itemId',
  authMiddleware,
  roleMiddleware('SUPER_ADMIN'),
  validateRequest(heroCardParamSchema, 'params'),
  deleteHeroCardHandler
);

export default router;
