import { Router } from 'express';
import { body, query } from 'express-validator';
import * as controller from '../controllers/booking.controller.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();

const passengerRules = body('passengers')
  .isArray({ min: 1, max: 6 })
  .withMessage('Provide between 1 and 6 passengers.');

router.get(
  '/refund-quote',
  authenticate,
  query('originalFare').isFloat({ min: 0 }),
  query('hoursBeforeDeparture').isFloat({ min: 0 }),
  validateRequest,
  asyncHandler(controller.getRefundQuote)
);

router.get(
  '/',
  authenticate,
  asyncHandler(controller.listBookings)
);

router.post(
  '/',
  authenticate,
  body('scheduleId').notEmpty(),
  passengerRules,
  body('passengers.*.fullName').isString().trim().isLength({ min: 2, max: 120 }),
  body('passengers.*.age').isInt({ min: 1, max: 120 }),
  body('passengers.*.gender').isIn(['Male', 'Female', 'Other']),
  body('passengers.*.email').isEmail(),
  body('passengers.*.phone').isString().trim().isLength({ min: 6, max: 25 }),
  body('selectedSeats').optional().isArray(),
  body('paymentMethod').isIn(['UPI', 'Debit Card', 'Credit Card', 'Net Banking']),
  body('isWaitingList').optional().isBoolean(),
  validateRequest,
  asyncHandler(controller.createBooking)
);

router.get('/:id', authenticate, asyncHandler(controller.getBooking));

router.post(
  '/:id/cancel',
  authenticate,
  body('cancelledAt').optional().isISO8601(),
  validateRequest,
  asyncHandler(controller.cancelBooking)
);

export default router;

// ---- Payments --------------------------------------------------------
export const paymentsRouter = Router();
paymentsRouter.get('/', authenticate, asyncHandler(controller.listPayments));
paymentsRouter.get('/:id', authenticate, asyncHandler(controller.getPayment));

// ---- Refunds ---------------------------------------------------------
export const refundsRouter = Router();
refundsRouter.get('/', authenticate, asyncHandler(controller.listRefunds));
refundsRouter.get('/:id', authenticate, asyncHandler(controller.getRefund));

// ---- Waiting list ----------------------------------------------------
export const waitingListRouter = Router();
waitingListRouter.get('/', authenticate, asyncHandler(controller.listWaitingList));
waitingListRouter.post(
  '/:id/promote',
  authenticate,
  requireAdmin,
  asyncHandler(controller.promoteWaitingList)
);

// ---- Passengers (admin) ----------------------------------------------
export const passengersRouter = Router();
passengersRouter.get(
  '/',
  authenticate,
  requireAdmin,
  asyncHandler(controller.listPassengers)
);
