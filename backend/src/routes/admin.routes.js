import { Router } from 'express';
import { query } from 'express-validator';
import * as controller from '../controllers/admin.controller.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();

router.get('/bootstrap', authenticate, asyncHandler(controller.bootstrap));

router.get('/admin/stats', authenticate, requireAdmin, asyncHandler(controller.stats));

router.get(
  '/admin/reports',
  authenticate,
  requireAdmin,
  query('startDate').optional().matches(/^\d{4}-\d{2}-\d{2}$/),
  query('endDate').optional().matches(/^\d{4}-\d{2}-\d{2}$/),
  query('routeId').optional().isString(),
  validateRequest,
  asyncHandler(controller.report)
);

router.get(
  '/admin/export',
  authenticate,
  requireAdmin,
  asyncHandler(controller.exportSnapshot)
);

router.get('/health', asyncHandler(controller.health));
router.get('/health/db', asyncHandler(controller.databaseHealth));

export default router;
