import { randomUUID } from 'node:crypto';
import { pool, withTransaction } from '../config/database.js';
import {
  badRequest,
  conflict,
  forbidden,
  notFound,
} from '../utils/errors.js';
import { formatCode, parseCode, requireCode } from '../utils/ids.js';
import {
  asArray,
  mapBooking,
  mapPayment,
  mapRefund,
  mapWaitingEntry,
} from '../utils/mappers.js';
import { generateSeatNumbers, normalizeSeatList } from '../utils/seats.js';
import { calculateRefund, refundQuoteByHours } from '../utils/refund.js';
import {
  parseDateInput,
  to12Hour,
  toIsoDateTime,
  toMySqlDateTime,
} from '../utils/time.js';

const PAYMENT_METHODS = ['UPI', 'Debit Card', 'Credit Card', 'Net Banking'];
const GENDERS = ['Male', 'Female', 'Other'];

const BOOKING_SELECT = `
  SELECT
    bk.booking_id,
    bk.pnr,
    bk.user_id,
    bk.schedule_id,
    bk.total_fare,
    bk.booking_date,
    bk.status,
    bk.seat_numbers,
    p.passenger_id,
    p.full_name,
    p.age,
    p.gender,
    p.email,
    p.phone,
    p.seat_number,
    pay.payment_id,
    pay.amount AS payment_amount,
    pay.method AS payment_method,
    pay.transaction_ref,
    pay.status AS payment_status,
    pay.paid_at,
    w.waiting_id,
    w.position AS waiting_position,
    w.status AS waiting_status,
    w.assigned_seats AS waiting_assigned_seats,
    w.requested_seats AS waiting_requested_seats,
    w.joined_at AS waiting_joined_at
  FROM bookings bk
  LEFT JOIN passengers p ON p.booking_id = bk.booking_id
  LEFT JOIN payments pay ON pay.payment_id = (
    SELECT p1.payment_id
    FROM payments p1
    WHERE p1.booking_id = bk.booking_id
    ORDER BY p1.payment_id DESC
    LIMIT 1
  )
  LEFT JOIN waiting_list w ON w.waiting_id = (
    SELECT w1.waiting_id
    FROM waiting_list w1
    WHERE w1.booking_id = bk.booking_id
      AND w1.status IN ('waiting', 'confirmed')
    ORDER BY w1.waiting_id DESC
    LIMIT 1
  )
`;

function groupBookingRows(rows) {
  const groups = new Map();

  for (const row of rows) {
    let group = groups.get(row.booking_id);
    if (!group) {
      group = {
        booking: {
          booking_id: row.booking_id,
          pnr: row.pnr,
          user_id: row.user_id,
          schedule_id: row.schedule_id,
          total_fare: row.total_fare,
          booking_date: row.booking_date,
          status: row.status,
          seat_numbers: row.seat_numbers,
        },
        passengers: [],
        payment: null,
        waiting: null,
      };
      groups.set(row.booking_id, group);
    }

    if (row.passenger_id !== null && row.passenger_id !== undefined) {
      group.passengers.push({
        passenger_id: row.passenger_id,
        full_name: row.full_name,
        age: row.age,
        gender: row.gender,
        email: row.email,
        phone: row.phone,
        seat_number: row.seat_number,
      });
    }

    if (row.payment_id !== null && row.payment_id !== undefined) {
      group.payment = {
        payment_id: row.payment_id,
        booking_id: row.booking_id,
        pnr: row.pnr,
        amount: row.payment_amount,
        method: row.payment_method,
        transaction_ref: row.transaction_ref,
        status: row.payment_status,
        paid_at: row.paid_at,
      };
    }

    if (row.waiting_id !== null && row.waiting_id !== undefined) {
      group.waiting = {
        waiting_id: row.waiting_id,
        booking_id: row.booking_id,
        schedule_id: row.schedule_id,
        position: row.waiting_position,
        status: row.waiting_status,
        assigned_seats: row.waiting_assigned_seats,
        requested_seats: row.waiting_requested_seats,
        joined_at: row.waiting_joined_at,
      };
    }
  }

  return [...groups.values()].map(mapBooking);
}

async function loadBookingDtos(executor, where = '', params = []) {
  const [rows] = await executor.query(
    `${BOOKING_SELECT} ${where} ORDER BY bk.booking_id DESC, p.passenger_id ASC`,
    params
  );
  return groupBookingRows(rows);
}

export async function loadBookingById(bookingId) {
  const bookings = await loadBookingDtos(pool, 'WHERE bk.booking_id = ?', [bookingId]);
  if (bookings.length === 0) throw notFound('Booking not found.');
  return bookings[0];
}

function bookingIdFromValue(value) {
  if (/^BG\d+/i.test(String(value))) return { pnr: String(value).toUpperCase() };
  const id = parseCode('booking', value);
  if (!Number.isInteger(id) || id <= 0) throw badRequest('Invalid booking identifier.');
  return { id };
}

export async function getBookingForUser(idOrPnr, user) {
  const lookup = bookingIdFromValue(idOrPnr);
  const bookings = lookup.pnr
    ? await loadBookingDtos(pool, 'WHERE bk.pnr = ?', [lookup.pnr])
    : await loadBookingDtos(pool, 'WHERE bk.booking_id = ?', [lookup.id]);

  if (bookings.length === 0) throw notFound('Booking not found.');
  const booking = bookings[0];
  const ownerId = parseCode('user', booking.userId);
  if (user.role !== 'admin' && ownerId !== Number(user.user_id)) {
    throw forbidden('You can only view your own bookings.');
  }
  return booking;
}

export async function listBookings({ user, scope = 'mine', status, search } = {}) {
  const canSeeAll = user.role === 'admin' && scope === 'all';
  const bookings = canSeeAll
    ? await loadBookingDtos(pool)
    : await loadBookingDtos(pool, 'WHERE bk.user_id = ?', [user.user_id]);

  let result = bookings;

  if (status && status !== 'All') {
    result = result.filter((booking) => booking.status === status);
  }

  if (search) {
    const term = String(search).trim().toLowerCase();
    result = result.filter((booking) => {
      if (booking.pnr.toLowerCase().includes(term)) return true;
      if (booking.id.toLowerCase().includes(term)) return true;
      return booking.passengers.some(
        (passenger) =>
          passenger.fullName.toLowerCase().includes(term) ||
          passenger.email.toLowerCase().includes(term) ||
          passenger.phone.toLowerCase().includes(term)
      );
    });
  }

  return result.sort(
    (a, b) => new Date(b.bookingDate).getTime() - new Date(a.bookingDate).getTime()
  );
}

export async function getBookedSeats(scheduleId) {
  const [rows] = await pool.query(
    `SELECT p.seat_number
     FROM passengers p
     JOIN bookings bk ON bk.booking_id = p.booking_id
     WHERE p.schedule_id = ?
       AND bk.status = 'active'
       AND p.seat_number IS NOT NULL
     ORDER BY p.seat_number`,
    [scheduleId]
  );
  return rows.map((row) => row.seat_number);
}

async function lockBookedSeats(connection, scheduleId) {
  const [rows] = await connection.query(
    `SELECT p.seat_number
     FROM passengers p
     JOIN bookings bk ON bk.booking_id = p.booking_id
     WHERE p.schedule_id = ?
       AND bk.status = 'active'
       AND p.seat_number IS NOT NULL
     FOR UPDATE`,
    [scheduleId]
  );
  return rows.map((row) => row.seat_number);
}

function normalizePassengers(passengers) {
  if (!Array.isArray(passengers) || passengers.length === 0) {
    throw badRequest('At least one passenger is required.');
  }
  if (passengers.length > 6) {
    throw badRequest('A single booking can contain at most 6 passengers.');
  }

  return passengers.map((passenger, index) => {
    const fullName = String(passenger.fullName || '').trim();
    const age = Number(passenger.age);
    const gender = passenger.gender;
    const email = String(passenger.email || '').trim().toLowerCase();
    const phone = String(passenger.phone || '').trim();

    if (fullName.length < 2) {
      throw badRequest(`Passenger ${index + 1} needs a full name.`);
    }
    if (!Number.isInteger(age) || age < 1 || age > 120) {
      throw badRequest(`Passenger ${index + 1} has an invalid age.`);
    }
    if (!GENDERS.includes(gender)) {
      throw badRequest(`Passenger ${index + 1} has an invalid gender.`);
    }
    if (!email.includes('@')) {
      throw badRequest(`Passenger ${index + 1} needs a valid e-mail address.`);
    }
    if (phone.length < 6) {
      throw badRequest(`Passenger ${index + 1} needs a valid phone number.`);
    }

    return { fullName, age, gender, email, phone };
  });
}

async function nextPnr(connection, journeyDate) {
  const prefix = `BG${String(journeyDate).replace(/-/g, '')}`;
  const [rows] = await connection.query(
    `SELECT pnr FROM bookings
     WHERE pnr LIKE ?
     ORDER BY pnr DESC
     LIMIT 1
     FOR UPDATE`,
    [`${prefix}%`]
  );

  let sequence = 1;
  if (rows.length > 0) {
    const suffix = Number(String(rows[0].pnr).slice(-4));
    if (Number.isFinite(suffix)) sequence = suffix + 1;
  }
  return `${prefix}${String(sequence).padStart(4, '0')}`;
}

function incrementPnr(pnr) {
  const prefix = pnr.slice(0, -4);
  const suffix = Number(pnr.slice(-4)) + 1;
  return `${prefix}${String(suffix).padStart(4, '0')}`;
}

async function insertBookingWithPnr(connection, booking, journeyDate) {
  let pnr = await nextPnr(connection, journeyDate);

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const [result] = await connection.query(
        `INSERT INTO bookings
          (pnr, user_id, schedule_id, total_fare, booking_date, status, seat_numbers)
         VALUES (?, ?, ?, ?, ?, 'active', ?)`,
        [pnr, booking.userId, booking.scheduleId, booking.totalFare, booking.bookingDate, booking.seatNumbers]
      );
      return { bookingId: result.insertId, pnr };
    } catch (error) {
      if (
        error.code === 'ER_DUP_ENTRY' &&
        String(error.message).includes('uq_bookings_pnr')
      ) {
        pnr = incrementPnr(pnr);
        continue;
      }
      throw error;
    }
  }

  throw conflict('Could not allocate a unique PNR. Please retry the booking.');
}

export async function createBooking({ user, input }) {
  const scheduleId = requireCode('schedule', input.scheduleId, 'schedule');
  const passengers = normalizePassengers(input.passengers);
  const isWaitingList = Boolean(input.isWaitingList);
  const paymentMethod = input.paymentMethod;

  if (!PAYMENT_METHODS.includes(paymentMethod)) {
    throw badRequest('Choose a valid payment method.');
  }

  const selectedSeats = normalizeSeatList(input.selectedSeats);
  if (!isWaitingList && selectedSeats.length !== passengers.length) {
    throw badRequest('Select exactly one seat for every passenger.');
  }

  const now = new Date();
  const nowSql = toMySqlDateTime(now);

  const outcome = await withTransaction(async (connection) => {
    const [scheduleRows] = await connection.query(
      `SELECT s.schedule_id, s.bus_id, s.route_id, s.journey_date,
              s.departure_time, s.arrival_time, s.fare, s.status,
              b.total_seats, b.bus_name
       FROM schedules s
       JOIN buses b ON b.bus_id = s.bus_id
       WHERE s.schedule_id = ?
       FOR UPDATE`,
      [scheduleId]
    );

    if (scheduleRows.length === 0) throw notFound('Schedule not found.');
    const schedule = scheduleRows[0];
    if (schedule.status !== 'Scheduled') {
      throw conflict('This trip is not open for booking.');
    }

    const totalSeats = Number(schedule.total_seats);
    const bookedSeats = await lockBookedSeats(connection, scheduleId);
    const bookedSet = new Set(bookedSeats);

    let waitingPosition = null;

    if (isWaitingList) {
      if (bookedSeats.length < totalSeats) {
        throw conflict('Seats are still available on this trip; please book a seat.');
      }

      const [positionRows] = await connection.query(
        `SELECT position
         FROM waiting_list
         WHERE schedule_id = ? AND status = 'waiting'
         ORDER BY position ASC
         FOR UPDATE`,
        [scheduleId]
      );
      waitingPosition =
        positionRows.reduce(
          (highest, row) => Math.max(highest, Number(row.position)),
          0
        ) + 1;
    } else {
      if (selectedSeats.length > totalSeats) {
        throw badRequest('The selected seat count exceeds the bus capacity.');
      }
      const validSeats = new Set(generateSeatNumbers(totalSeats));
      for (const seat of selectedSeats) {
        if (!validSeats.has(seat)) {
          throw badRequest(`Seat ${seat} does not exist on this bus.`);
        }
        if (bookedSet.has(seat)) {
          throw conflict(`Seat ${seat} is already booked on this trip.`);
        }
      }
    }

    const totalFare = Number(schedule.fare) * passengers.length;
    const seatSnapshot = isWaitingList ? [] : selectedSeats;

    const { bookingId, pnr } = await insertBookingWithPnr(
      connection,
      {
        userId: user.user_id,
        scheduleId,
        totalFare,
        bookingDate: nowSql,
        seatNumbers: JSON.stringify(seatSnapshot),
      },
      schedule.journey_date
    );

    const passengerValues = passengers.map((passenger, index) => [
      bookingId,
      scheduleId,
      passenger.fullName,
      passenger.age,
      passenger.gender,
      passenger.email,
      passenger.phone,
      isWaitingList ? null : selectedSeats[index],
    ]);

    await connection.query(
      `INSERT INTO passengers
        (booking_id, schedule_id, full_name, age, gender, email, phone, seat_number)
       VALUES ?`,
      [passengerValues]
    );

    const transactionRef = `TXN-${randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase()}`;
    await connection.query(
      `INSERT INTO payments
        (booking_id, amount, method, transaction_ref, status, paid_at)
       VALUES (?, ?, ?, ?, 'success', ?)`,
      [bookingId, totalFare, paymentMethod, transactionRef, nowSql]
    );

    if (isWaitingList) {
      const primary = passengers[0];
      await connection.query(
        `INSERT INTO waiting_list
          (booking_id, schedule_id, passenger_name, passenger_phone,
           passenger_email, requested_seats, position, status, assigned_seats, joined_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'waiting', NULL, ?)`,
        [
          bookingId,
          scheduleId,
          primary.fullName,
          primary.phone,
          primary.email,
          passengers.length,
          waitingPosition,
          nowSql,
        ]
      );
    }

    return { bookingId, pnr, waitingPosition, isWaitingList };
  });

  return {
    booking: await loadBookingById(outcome.bookingId),
    ...outcome,
  };
}

async function freeSeatsFor(connection, scheduleId, totalSeats) {
  const [rows] = await connection.query(
    `SELECT p.seat_number
     FROM passengers p
     JOIN bookings bk ON bk.booking_id = p.booking_id
     WHERE p.schedule_id = ?
       AND bk.status = 'active'
       AND p.seat_number IS NOT NULL`,
    [scheduleId]
  );
  const occupied = new Set(rows.map((row) => row.seat_number));
  return generateSeatNumbers(totalSeats).filter((seat) => !occupied.has(seat));
}

async function assignSeatsToBooking(connection, bookingId, seats) {
  const [passengers] = await connection.query(
    `SELECT passenger_id FROM passengers
     WHERE booking_id = ? ORDER BY passenger_id ASC`,
    [bookingId]
  );

  for (let index = 0; index < passengers.length && index < seats.length; index += 1) {
    await connection.query(
      'UPDATE passengers SET seat_number = ? WHERE passenger_id = ?',
      [seats[index], passengers[index].passenger_id]
    );
  }
}

async function renumberWaitingQueue(connection, scheduleId) {
  const [rows] = await connection.query(
    `SELECT waiting_id FROM waiting_list
     WHERE schedule_id = ? AND status = 'waiting'
     ORDER BY position ASC, waiting_id ASC`,
    [scheduleId]
  );

  for (let index = 0; index < rows.length; index += 1) {
    await connection.query(
      'UPDATE waiting_list SET position = ? WHERE waiting_id = ?',
      [index + 1, rows[index].waiting_id]
    );
  }
}

async function promoteCandidate(connection, schedule) {
  const totalSeats = Number(schedule.total_seats);
  const freeSeats = await freeSeatsFor(connection, schedule.schedule_id, totalSeats);

  const [queue] = await connection.query(
    `SELECT * FROM waiting_list
     WHERE schedule_id = ? AND status = 'waiting'
     ORDER BY position ASC, waiting_id ASC
     FOR UPDATE`,
    [schedule.schedule_id]
  );

  const candidate = queue.find(
    (entry) => Number(entry.requested_seats) <= freeSeats.length
  );
  if (!candidate) return null;

  const released = asArray(schedule.seat_numbers);
  const preferred = [];
  for (const seat of released) {
    if (freeSeats.includes(seat) && !preferred.includes(seat)) preferred.push(seat);
  }
  for (const seat of freeSeats) {
    if (!preferred.includes(seat)) preferred.push(seat);
  }

  const assigned = preferred.slice(0, Number(candidate.requested_seats));
  if (assigned.length < Number(candidate.requested_seats)) return null;

  await connection.query(
    `UPDATE waiting_list
     SET status = 'confirmed', assigned_seats = ?
     WHERE waiting_id = ?`,
    [JSON.stringify(assigned), candidate.waiting_id]
  );

  await connection.query(
    `UPDATE bookings SET seat_numbers = ? WHERE booking_id = ?`,
    [JSON.stringify(assigned), candidate.booking_id]
  );

  await assignSeatsToBooking(connection, candidate.booking_id, assigned);
  await renumberWaitingQueue(connection, schedule.schedule_id);

  return { ...candidate, assigned };
}

async function loadRefund(refundId) {
  const [rows] = await pool.query(
    `SELECT rf.*, bk.pnr
     FROM refunds rf
     JOIN bookings bk ON bk.booking_id = rf.booking_id
     WHERE rf.refund_id = ?`,
    [refundId]
  );
  if (rows.length === 0) throw notFound('Refund not found.');
  return mapRefund(rows[0]);
}

export async function cancelBooking({ user, idOrPnr, cancelledAt }) {
  const lookup = bookingIdFromValue(idOrPnr);
  const cancelDate = cancelledAt ? parseDateInput(cancelledAt) : new Date();
  if (!cancelDate) throw badRequest('Invalid cancellation timestamp.');
  const cancelSql = toMySqlDateTime(cancelDate);

  const outcome = await withTransaction(async (connection) => {
    // Lock in a consistent global order: schedule row first, then booking,
    // passengers and waiting-list rows. Booking creation uses the same order,
    // which prevents lock-order deadlocks between booking and cancellation.
    const [lookupRows] = await connection.query(
      `SELECT bk.schedule_id
       FROM bookings bk
       WHERE ${lookup.pnr ? 'bk.pnr = ?' : 'bk.booking_id = ?'}`,
      [lookup.pnr || lookup.id]
    );
    if (lookupRows.length === 0) throw notFound('Booking not found.');

    await connection.query(
      'SELECT schedule_id FROM schedules WHERE schedule_id = ? FOR UPDATE',
      [lookupRows[0].schedule_id]
    );

    const [rows] = await connection.query(
      `SELECT bk.booking_id, bk.pnr, bk.user_id, bk.schedule_id,
              bk.total_fare, bk.status, bk.seat_numbers, bk.booking_date,
              s.journey_date, s.departure_time, s.arrival_time,
              s.status AS schedule_status,
              b.bus_id, b.total_seats
       FROM bookings bk
       JOIN schedules s ON s.schedule_id = bk.schedule_id
       JOIN buses b ON b.bus_id = s.bus_id
       WHERE ${lookup.pnr ? 'bk.pnr = ?' : 'bk.booking_id = ?'}
       FOR UPDATE`,
      [lookup.pnr || lookup.id]
    );

    if (rows.length === 0) throw notFound('Booking not found.');
    const booking = rows[0];

    if (user.role !== 'admin' && Number(booking.user_id) !== Number(user.user_id)) {
      throw forbidden('You can only cancel your own bookings.');
    }
    if (booking.status === 'cancelled') {
      throw conflict('This booking is already cancelled.');
    }

    const refund = calculateRefund({
      journeyDate: booking.journey_date,
      departureTime: booking.departure_time,
      originalFare: Number(booking.total_fare),
      cancelDate,
    });

    await connection.query(
      "UPDATE bookings SET status = 'cancelled' WHERE booking_id = ?",
      [booking.booking_id]
    );

    await connection.query(
      `UPDATE passengers SET seat_number = NULL
       WHERE booking_id = ? AND seat_number IS NOT NULL`,
      [booking.booking_id]
    );

    await connection.query(
      `UPDATE payments SET status = 'refunded'
       WHERE booking_id = ? AND status = 'success'`,
      [booking.booking_id]
    );

    // A waiting entry belonging to this booking must leave the queue.
    await connection.query(
      `UPDATE waiting_list SET status = 'cancelled'
       WHERE booking_id = ? AND status = 'waiting'`,
      [booking.booking_id]
    );

    const [paymentRows] = await connection.query(
      `SELECT payment_id FROM payments
       WHERE booking_id = ? ORDER BY payment_id DESC LIMIT 1`,
      [booking.booking_id]
    );
    const paymentId = paymentRows[0]?.payment_id || null;

    const [passengerRows] = await connection.query(
      `SELECT full_name FROM passengers
       WHERE booking_id = ? ORDER BY passenger_id ASC LIMIT 1`,
      [booking.booking_id]
    );
    const passengerName = passengerRows[0]?.full_name || 'Passenger';

    const [refundResult] = await connection.query(
      `INSERT INTO refunds
        (booking_id, payment_id, passenger_name, original_fare, cancelled_at,
         hours_before_departure, refund_percentage, refund_amount, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'processed')`,
      [
        booking.booking_id,
        paymentId,
        passengerName,
        booking.total_fare,
        cancelSql,
        refund.hoursBeforeDeparture,
        refund.refundPercentage,
        refund.refundAmount,
      ]
    );

    let promoted = null;
    if (booking.schedule_status === 'Scheduled') {
      const candidate = await promoteCandidate(connection, booking);
      if (candidate) {
        promoted = {
          name: candidate.passenger_name,
          pnr: candidate.pnr,
          seats: candidate.assigned,
        };
      }
    }

    return {
      refundId: refundResult.insertId,
      promoted,
      bookingId: booking.booking_id,
    };
  });

  return {
    booking: await loadBookingById(outcome.bookingId),
    refund: await loadRefund(outcome.refundId),
    promotedPassenger: outcome.promoted?.name,
    promotedWaiting: outcome.promoted,
  };
}

export async function promoteWaitingListEntry({ waitingId }) {
  const id = requireCode('waiting', waitingId, 'waiting-list');
  const outcome = await withTransaction(async (connection) => {
    // Same lock order as booking and cancellation: schedule first, then
    // queue rows. This keeps concurrent cancellation/promotion safe.
    const [lookupRows] = await connection.query(
      'SELECT schedule_id FROM waiting_list WHERE waiting_id = ?',
      [id]
    );
    if (lookupRows.length === 0) throw notFound('Waiting-list entry not found.');

    const [scheduleRows] = await connection.query(
      `SELECT s.schedule_id, s.status, b.total_seats
       FROM schedules s
       JOIN buses b ON b.bus_id = s.bus_id
       WHERE s.schedule_id = ?
       FOR UPDATE`,
      [lookupRows[0].schedule_id]
    );
    if (scheduleRows.length === 0) throw notFound('Schedule not found.');
    const schedule = scheduleRows[0];
    if (schedule.status !== 'Scheduled') {
      throw conflict('Only scheduled trips can be promoted.');
    }

    const [rows] = await connection.query(
      'SELECT * FROM waiting_list WHERE waiting_id = ? FOR UPDATE',
      [id]
    );
    if (rows.length === 0) throw notFound('Waiting-list entry not found.');
    const entry = rows[0];
    if (entry.status !== 'waiting') {
      throw conflict('This waiting-list entry is not active.');
    }

    const freeSeats = await freeSeatsFor(
      connection,
      entry.schedule_id,
      Number(schedule.total_seats)
    );
    if (freeSeats.length < Number(entry.requested_seats)) {
      throw conflict(
        `Need ${entry.requested_seats} free seat(s); only ${freeSeats.length} available.`
      );
    }

    const assigned = freeSeats.slice(0, Number(entry.requested_seats));
    await connection.query(
      `UPDATE waiting_list SET status = 'confirmed', assigned_seats = ?
       WHERE waiting_id = ?`,
      [JSON.stringify(assigned), id]
    );
    await connection.query(
      `UPDATE bookings SET seat_numbers = ? WHERE booking_id = ?`,
      [JSON.stringify(assigned), entry.booking_id]
    );
    await assignSeatsToBooking(connection, entry.booking_id, assigned);
    await renumberWaitingQueue(connection, entry.schedule_id);

    return { bookingId: entry.booking_id };
  });

  return {
    booking: await loadBookingById(outcome.bookingId),
    waitingList: await listWaitingList({}),
  };
}

export async function listWaitingList({ user, scheduleId, status } = {}) {
  const where = [];
  const params = [];

  if (scheduleId) {
    where.push('w.schedule_id = ?');
    params.push(requireCode('schedule', scheduleId, 'schedule'));
  }
  if (status && status !== 'All') {
    const map = { Waiting: 'waiting', Confirmed: 'confirmed', Cancelled: 'cancelled' };
    if (!map[status]) throw badRequest('Invalid waiting-list status.');
    where.push('w.status = ?');
    params.push(map[status]);
  }
  if (user && user.role !== 'admin') {
    where.push('bk.user_id = ?');
    params.push(user.user_id);
  }

  const [rows] = await pool.query(
    `SELECT w.*, bk.pnr
     FROM waiting_list w
     JOIN bookings bk ON bk.booking_id = w.booking_id
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY CASE WHEN w.status = 'waiting' THEN 0 ELSE 1 END,
              w.position ASC, w.waiting_id ASC`,
    params
  );

  const bookings =
    user && user.role !== 'admin'
      ? await loadBookingDtos(pool, 'WHERE bk.user_id = ?', [user.user_id])
      : await loadBookingDtos(pool);
  const byId = new Map(bookings.map((booking) => [booking.id, booking]));

  return rows.map((row) => {
    const booking = byId.get(formatCode('booking', row.booking_id));
    return mapWaitingEntry(row, {
      pnr: row.pnr,
      passengers: booking?.passengers || [],
    });
  });
}

export async function listPayments({ user } = {}) {
  const where = user && user.role !== 'admin' ? 'WHERE bk.user_id = ?' : '';
  const params = where ? [user.user_id] : [];
  const [rows] = await pool.query(
    `SELECT pay.*, bk.pnr
     FROM payments pay
     JOIN bookings bk ON bk.booking_id = pay.booking_id
     ${where}
     ORDER BY pay.paid_at DESC, pay.payment_id DESC`,
    params
  );
  return rows.map(mapPayment);
}

export async function getPaymentForUser(paymentId, user) {
  const id = requireCode('payment', paymentId, 'payment');
  const [rows] = await pool.query(
    `SELECT pay.*, bk.pnr, bk.user_id
     FROM payments pay
     JOIN bookings bk ON bk.booking_id = pay.booking_id
     WHERE pay.payment_id = ?`,
    [id]
  );
  if (rows.length === 0) throw notFound('Payment not found.');
  if (user.role !== 'admin' && Number(rows[0].user_id) !== Number(user.user_id)) {
    throw forbidden('You can only view your own payments.');
  }
  return mapPayment(rows[0]);
}

export async function listRefunds({ user } = {}) {
  const where = user && user.role !== 'admin' ? 'WHERE bk.user_id = ?' : '';
  const params = where ? [user.user_id] : [];
  const [rows] = await pool.query(
    `SELECT rf.*, bk.pnr
     FROM refunds rf
     JOIN bookings bk ON bk.booking_id = rf.booking_id
     ${where}
     ORDER BY rf.cancelled_at DESC, rf.refund_id DESC`,
    params
  );
  return rows.map(mapRefund);
}

export async function getRefundForUser(refundId, user) {
  const id = requireCode('refund', refundId, 'refund');
  const [rows] = await pool.query(
    `SELECT rf.*, bk.pnr, bk.user_id
     FROM refunds rf
     JOIN bookings bk ON bk.booking_id = rf.booking_id
     WHERE rf.refund_id = ?`,
    [id]
  );
  if (rows.length === 0) throw notFound('Refund not found.');
  if (user.role !== 'admin' && Number(rows[0].user_id) !== Number(user.user_id)) {
    throw forbidden('You can only view your own refunds.');
  }
  return mapRefund(rows[0]);
}

export function quoteRefund({ originalFare, hoursBeforeDeparture }) {
  const fare = Number(originalFare);
  if (!Number.isFinite(fare) || fare < 0) {
    throw badRequest('Original fare must be zero or greater.');
  }
  return refundQuoteByHours(fare, hoursBeforeDeparture);
}

export async function listPassengers({ search } = {}) {
  const where = [];
  const params = [];
  if (search) {
    where.push('(p.full_name LIKE ? OR p.email LIKE ? OR p.phone LIKE ? OR bk.pnr LIKE ?)');
    const term = `%${String(search).trim()}%`;
    params.push(term, term, term, term);
  }

  const [rows] = await pool.query(
    `SELECT p.*, bk.pnr, bk.status AS booking_status,
            s.journey_date, s.departure_time, r.source, r.destination
     FROM passengers p
     JOIN bookings bk ON bk.booking_id = p.booking_id
     JOIN schedules s ON s.schedule_id = p.schedule_id
     JOIN routes r ON r.route_id = s.route_id
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY bk.booking_id DESC, p.passenger_id ASC`,
    params
  );

  return rows.map((row) => ({
    id: formatCode('passenger', row.passenger_id),
    bookingId: formatCode('booking', row.booking_id),
    pnr: row.pnr,
    scheduleId: formatCode('schedule', row.schedule_id),
    fullName: row.full_name,
    age: Number(row.age),
    gender: row.gender,
    email: row.email,
    phone: row.phone,
    seatNumber: row.seat_number,
    routeLabel: `${row.source} → ${row.destination}`,
    journeyDate: row.journey_date,
    departureTime: to12Hour(row.departure_time),
    bookingStatus: row.booking_status === 'cancelled' ? 'Cancelled' : 'Confirmed',
    status: row.booking_status === 'cancelled' ? 'Cancelled' : 'Confirmed',
  }));
}
