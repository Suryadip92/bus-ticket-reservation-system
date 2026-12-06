import * as bookingService from '../services/booking.service.js';

export async function listBookings(req, res) {
  const data = await bookingService.listBookings({
    user: req.user,
    scope: req.query.scope,
    status: req.query.status,
    search: req.query.search,
  });
  res.json({ success: true, data });
}

export async function getBooking(req, res) {
  const data = await bookingService.getBookingForUser(req.params.id, req.user);
  res.json({ success: true, data });
}

export async function createBooking(req, res) {
  const result = await bookingService.createBooking({ user: req.user, input: req.body });
  res.status(201).json({ success: true, data: result });
}

export async function cancelBooking(req, res) {
  const result = await bookingService.cancelBooking({
    user: req.user,
    idOrPnr: req.params.id,
    cancelledAt: req.body?.cancelledAt,
  });
  res.json({ success: true, data: result });
}

export async function getRefundQuote(req, res) {
  const data = bookingService.quoteRefund({
    originalFare: req.query.originalFare,
    hoursBeforeDeparture: req.query.hoursBeforeDeparture,
  });
  res.json({ success: true, data });
}

export async function listPayments(req, res) {
  const data = await bookingService.listPayments({ user: req.user });
  res.json({ success: true, data });
}

export async function getPayment(req, res) {
  const data = await bookingService.getPaymentForUser(req.params.id, req.user);
  res.json({ success: true, data });
}

export async function listRefunds(req, res) {
  const data = await bookingService.listRefunds({ user: req.user });
  res.json({ success: true, data });
}

export async function getRefund(req, res) {
  const data = await bookingService.getRefundForUser(req.params.id, req.user);
  res.json({ success: true, data });
}

export async function listWaitingList(req, res) {
  const data = await bookingService.listWaitingList({
    user: req.user,
    scheduleId: req.query.scheduleId,
    status: req.query.status,
  });
  res.json({ success: true, data });
}

export async function promoteWaitingList(req, res) {
  const data = await bookingService.promoteWaitingListEntry({
    waitingId: req.params.id,
  });
  res.json({ success: true, data });
}

export async function listPassengers(req, res) {
  const data = await bookingService.listPassengers({ search: req.query.search });
  res.json({ success: true, data });
}
