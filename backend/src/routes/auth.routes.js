import { Router } from 'express';
import { body } from 'express-validator';
import * as controller from '../controllers/auth.controller.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();

const emailRule = body('email')
  .isString()
  .trim()
  .toLowerCase()
  .isEmail()
  .withMessage('Enter a valid e-mail address.');

router.post(
  '/login',
  emailRule,
  body('password').isString().isLength({ min: 1 }).withMessage('Password is required.'),
  validateRequest,
  asyncHandler(controller.login)
);

router.post(
  '/demo-login',
  emailRule,
  validateRequest,
  asyncHandler(controller.demoLogin)
);

router.post(
  '/register',
  body('fullName').isString().trim().isLength({ min: 2, max: 120 }),
  emailRule,
  body('phone').isString().trim().isLength({ min: 6, max: 25 }),
  body('city').isString().trim().isLength({ min: 2, max: 80 }),
  body('password').isString().isLength({ min: 8, max: 100 }),
  validateRequest,
  asyncHandler(controller.register)
);

router.get('/me', authenticate, asyncHandler(controller.me));

router.put(
  '/me',
  authenticate,
  body('name').optional().isString().trim().isLength({ min: 2, max: 120 }),
  body('email').optional().isString().trim().toLowerCase().isEmail(),
  body('phone').optional().isString().trim().isLength({ min: 6, max: 25 }),
  body('city').optional().isString().trim().isLength({ min: 2, max: 80 }),
  validateRequest,
  asyncHandler(controller.updateMe)
);

export default router;
