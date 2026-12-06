import { formatCode } from './ids.js';
import { to12Hour, toIsoDateTime } from './time.js';

export function asArray(value) {
  if (Array.isArray(value)) return value;
  if (value === null || value === undefined || value === '') return [];
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function mapUser(row) {
  if (!row) return null;
  return {
    id: formatCode('user', row.user_id),
    name: row.full_name,
    email: row.email,
    phone: row.phone,
    city: row.city,
    role: row.role === 'admin' ? 'Admin' : 'Customer',
  };
}

export function mapBus(row) {
  return {
    id: formatCode('bus', row.bus_id),
    busNumber: row.bus_number,
    name: row.bus_name,
    operator: row.operator,
    busType: row.bus_type,
    isAC: Boolean(row.is_ac),
    seatCategory: row.seat_category,
    totalSeats: Number(row.total_seats),
    rating: Number(row.rating),
    amenities: asArray(row.amenities),
    image: row.image_url || '',
  };
}

export function mapRoute(row) {
  return {
    id: formatCode('route', row.route_id),
    source: row.source,
    destination: row.destination,
    stops: asArray(row.stops),
    distanceKm: Number(row.distance_km),
    estimatedDuration: row.estimated_duration,
  };
}

export function mapSchedule(row) {
  return {
    id: formatCode('schedule', row.schedule_id),
    busId: formatCode('bus', row.bus_id),
    routeId: formatCode('route', row.route_id),
    journeyDate: row.journey_date,
    departureTime: to12Hour(row.departure_time),
    arrivalTime: to12Hour(row.arrival_time),
    fare: Number(row.fare),
    status: row.status,
  };
}

export function mapPaymentStatus(status) {
  switch (status) {
    case 'success':
      return 'Paid';
    case 'refunded':
      return 'Refunded';
    default:
      return 'Pending';
  }
}

export function mapPayment(row) {
  return {
    id: formatCode('payment', row.payment_id),
    bookingId: formatCode('booking', row.booking_id),
    pnr: row.pnr,
    amount: Number(row.amount),
    method: row.method,
    transactionRef: row.transaction_ref,
    status:
      row.status === 'success'
        ? 'Success'
        : row.status === 'refunded'
          ? 'Refunded'
          : 'Pending',
    paidAt: toIsoDateTime(row.paid_at),
  };
}

export function mapRefund(row) {
  return {
    id: formatCode('refund', row.refund_id),
    bookingId: formatCode('booking', row.booking_id),
    pnr: row.pnr,
    passengerName: row.passenger_name,
    originalFare: Number(row.original_fare),
    cancelledAt: toIsoDateTime(row.cancelled_at),
    hoursBeforeDeparture: Number(row.hours_before_departure),
    refundPercentage: Number(row.refund_percentage),
    refundAmount: Number(row.refund_amount),
    status: row.status === 'processed' ? 'Processed' : 'Pending',
  };
}

export function mapWaitingStatus(status) {
  switch (status) {
    case 'waiting':
      return 'Waiting';
    case 'confirmed':
      return 'Confirmed';
    default:
      return 'Cancelled';
  }
}

function waitingSeatLabels(position, count) {
  const labels = [];
  for (let index = 0; index < count; index += 1) {
    labels.push(index === 0 ? `WL-${position}` : `WL-${position}.${index + 1}`);
  }
  return labels;
}

/**
 * Builds the exact Booking shape the React UI already consumes.
 */
export function mapBooking({ booking, passengers, payment, waiting }) {
  const snapshot = asArray(booking.seat_numbers);
  const orderedPassengers = [...passengers].sort(
    (a, b) => Number(a.passenger_id) - Number(b.passenger_id)
  );

  let status = 'Confirmed';
  if (booking.status === 'cancelled') status = 'Cancelled';
  else if (waiting && waiting.status === 'waiting') status = 'Waiting List';

  let displaySeats;
  if (status === 'Waiting List' && waiting) {
    displaySeats = waitingSeatLabels(
      Number(waiting.position),
      orderedPassengers.length || Number(waiting.requested_seats) || 1
    );
  } else if (status === 'Cancelled') {
    displaySeats = snapshot;
  } else {
    displaySeats = orderedPassengers
      .map((passenger) => passenger.seat_number)
      .filter(Boolean);
  }

  const passengerDtos = orderedPassengers.map((passenger, index) => ({
    id: formatCode('passenger', passenger.passenger_id),
    fullName: passenger.full_name,
    age: Number(passenger.age),
    gender: passenger.gender,
    email: passenger.email,
    phone: passenger.phone,
    seatNumber:
      passenger.seat_number || displaySeats[index] || snapshot[index] || '',
  }));

  return {
    id: formatCode('booking', booking.booking_id),
    pnr: booking.pnr,
    scheduleId: formatCode('schedule', booking.schedule_id),
    userId: formatCode('user', booking.user_id),
    passengers: passengerDtos,
    seatNumbers: displaySeats,
    totalFare: Number(booking.total_fare),
    bookingDate: toIsoDateTime(booking.booking_date),
    status,
    paymentStatus: payment ? mapPaymentStatus(payment.status) : 'Pending',
    paymentMethod: payment ? payment.method : 'UPI',
    ...(status === 'Waiting List' && waiting
      ? { waitingPosition: Number(waiting.position) }
      : {}),
  };
}

export function mapWaitingEntry(row, { pnr, passengers = [] } = {}) {
  const assignedSeats = asArray(row.assigned_seats);
  return {
    id: formatCode('waiting', row.waiting_id),
    bookingId: formatCode('booking', row.booking_id),
    pnr: pnr || row.pnr,
    scheduleId: formatCode('schedule', row.schedule_id),
    passengerName: row.passenger_name,
    passengerPhone: row.passenger_phone,
    passengerEmail: row.passenger_email,
    passengers,
    requestedSeats: Number(row.requested_seats),
    position: Number(row.position),
    status: mapWaitingStatus(row.status),
    ...(assignedSeats.length > 0 ? { assignedSeats } : {}),
    joinedAt: toIsoDateTime(row.joined_at),
  };
}
