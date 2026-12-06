import { Router } from 'express';
import authRouter from './auth.routes.js';
import catalogRouter from './catalog.routes.js';
import bookingRouter, {
  passengersRouter,
  paymentsRouter,
  refundsRouter,
  waitingListRouter,
} from './booking.routes.js';
import adminRouter from './admin.routes.js';

const api = Router();

api.use('/auth', authRouter);
api.use('/', adminRouter);
api.use('/', catalogRouter);
api.use('/bookings', bookingRouter);
api.use('/payments', paymentsRouter);
api.use('/refunds', refundsRouter);
api.use('/waiting-list', waitingListRouter);
api.use('/passengers', passengersRouter);

export default api;
