import express from 'express';
import { getRolesHandler } from './role.controller.js';

const router = express.Router();

// GET /api/roles - return available roles (id, name, permissions)
// Public endpoint so frontend can fetch roles before authentication
router.get('/', getRolesHandler);

export default router;
