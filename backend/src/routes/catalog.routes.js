import { Router } from 'express';
import { body } from 'express-validator';
import * as controller from '../controllers/catalog.controller.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();

const busRules = [
  body('name').isString().trim().isLength({ min: 2, max: 100 }),
  body('busNumber').isString().trim().isLength({ min: 4, max: 20 }),
  body('operator').optional().isString().trim().isLength({ max: 120 }),
  body('busType').isIn(['AC Sleeper', 'AC Seater', 'Non-AC Sleeper', 'Non-AC Seater']),
  body('seatCategory').isIn(['Sleeper', 'Seater']),
  body('totalSeats').isInt({ min: 1, max: 60 }),
  body('rating').optional().isFloat({ min: 0, max: 5 }),
  body('amenities').optional().isArray(),
  body('image').optional({ nullable: true }).isString(),
];

const routeRules = [
  body('source').isString().trim().isLength({ min: 2, max: 80 }),
  body('destination').isString().trim().isLength({ min: 2, max: 80 }),
  body('stops').optional().isArray(),
  body('distanceKm').optional().isFloat({ min: 0 }),
  body('estimatedDuration').optional().isString().trim().isLength({ max: 30 }),
];

const scheduleRules = [
  body('busId').notEmpty(),
  body('routeId').notEmpty(),
  body('journeyDate').matches(/^\d{4}-\d{2}-\d{2}$/),
  body('departureTime').isString().trim().notEmpty(),
  body('arrivalTime').isString().trim().notEmpty(),
  body('fare').isFloat({ min: 0 }),
  body('status').optional().isIn(['Scheduled', 'Departed', 'Cancelled']),
];

// ---- Buses -----------------------------------------------------------
router.get('/buses', asyncHandler(controller.listBuses));
router.get('/buses/:id', asyncHandler(controller.getBus));
router.post(
  '/buses',
  authenticate,
  requireAdmin,
  busRules,
  validateRequest,
  asyncHandler(controller.createBus)
);
router.put(
  '/buses/:id',
  authenticate,
  requireAdmin,
  busRules,
  validateRequest,
  asyncHandler(controller.updateBus)
);
router.delete('/buses/:id', authenticate, requireAdmin, asyncHandler(controller.deleteBus));

// ---- Routes ----------------------------------------------------------
router.get('/routes', asyncHandler(controller.listRoutes));
router.get('/routes/:id', asyncHandler(controller.getRoute));
router.post(
  '/routes',
  authenticate,
  requireAdmin,
  routeRules,
  validateRequest,
  asyncHandler(controller.createRoute)
);
router.put(
  '/routes/:id',
  authenticate,
  requireAdmin,
  routeRules,
  validateRequest,
  asyncHandler(controller.updateRoute)
);
router.delete('/routes/:id', authenticate, requireAdmin, asyncHandler(controller.deleteRoute));

// ---- Schedules -------------------------------------------------------
router.get('/schedules', asyncHandler(controller.listSchedules));
router.get('/schedules/:id/seats', asyncHandler(controller.getSeatAvailability));
router.get('/schedules/:id', asyncHandler(controller.getSchedule));
router.post(
  '/schedules',
  authenticate,
  requireAdmin,
  scheduleRules,
  validateRequest,
  asyncHandler(controller.createSchedule)
);
router.put(
  '/schedules/:id',
  authenticate,
  requireAdmin,
  scheduleRules,
  validateRequest,
  asyncHandler(controller.updateSchedule)
);
router.delete(
  '/schedules/:id',
  authenticate,
  requireAdmin,
  asyncHandler(controller.deleteSchedule)
);

export default router;
