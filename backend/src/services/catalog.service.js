import { pool } from '../config/database.js';
import {
  badRequest,
  conflict,
  notFound,
} from '../utils/errors.js';
import { formatCode, requireCode } from '../utils/ids.js';
import { asArray, mapBus, mapRoute, mapSchedule } from '../utils/mappers.js';
import { generateSeatNumbers } from '../utils/seats.js';
import { toDateOnly, toSqlTime } from '../utils/time.js';

const BUS_TYPES = ['AC Sleeper', 'AC Seater', 'Non-AC Sleeper', 'Non-AC Seater'];
const SEAT_CATEGORIES = ['Sleeper', 'Seater'];
const SCHEDULE_STATUSES = ['Scheduled', 'Departed', 'Cancelled'];

// ---------------------------------------------------------------------
// Buses
// ---------------------------------------------------------------------
export async function listBuses({ search } = {}) {
  const params = [];
  let where = '';
  if (search) {
    where = `WHERE bus_name LIKE ? OR operator LIKE ? OR bus_number LIKE ?`;
    const term = `%${String(search).trim()}%`;
    params.push(term, term, term);
  }
  const [rows] = await pool.query(
    `SELECT * FROM buses ${where} ORDER BY bus_name ASC`,
    params
  );
  return rows.map(mapBus);
}

export async function getBus(idOrCode) {
  const id = requireCode('bus', idOrCode, 'bus');
  const [rows] = await pool.query('SELECT * FROM buses WHERE bus_id = ?', [id]);
  if (rows.length === 0) throw notFound('Bus not found.');
  return mapBus(rows[0]);
}

function validateBusInput(input) {
  if (!input.name || String(input.name).trim().length < 2) {
    throw badRequest('Bus name is required.');
  }
  if (!input.busNumber || String(input.busNumber).trim().length < 4) {
    throw badRequest('Bus registration number is required.');
  }
  if (!BUS_TYPES.includes(input.busType)) throw badRequest('Invalid bus type.');
  if (!SEAT_CATEGORIES.includes(input.seatCategory)) {
    throw badRequest('Invalid seat category.');
  }
  const totalSeats = Number(input.totalSeats);
  if (!Number.isInteger(totalSeats) || totalSeats < 1 || totalSeats > 60) {
    throw badRequest('Total seats must be between 1 and 60.');
  }
  const rating = Number(input.rating ?? 4.5);
  if (!Number.isFinite(rating) || rating < 0 || rating > 5) {
    throw badRequest('Rating must be between 0 and 5.');
  }
  return {
    name: String(input.name).trim(),
    busNumber: String(input.busNumber).trim().toUpperCase(),
    operator: String(input.operator || input.name).trim(),
    busType: input.busType,
    isAC: Boolean(input.isAC),
    seatCategory: input.seatCategory,
    totalSeats,
    rating,
    amenities: JSON.stringify(Array.isArray(input.amenities) ? input.amenities : []),
    image: input.image ? String(input.image) : null,
  };
}

export async function createBus(input) {
  const bus = validateBusInput(input);
  const [result] = await pool.query(
    `INSERT INTO buses
      (bus_number, bus_name, operator, bus_type, is_ac, seat_category,
       total_seats, rating, amenities, image_url)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      bus.busNumber,
      bus.name,
      bus.operator,
      bus.busType,
      bus.isAC ? 1 : 0,
      bus.seatCategory,
      bus.totalSeats,
      bus.rating,
      bus.amenities,
      bus.image,
    ]
  );
  return getBus(result.insertId);
}

export async function updateBus(idOrCode, input) {
  const id = requireCode('bus', idOrCode, 'bus');
  const bus = validateBusInput(input);
  const [result] = await pool.query(
    `UPDATE buses SET
       bus_number = ?, bus_name = ?, operator = ?, bus_type = ?,
       is_ac = ?, seat_category = ?, total_seats = ?, rating = ?,
       amenities = ?, image_url = ?
     WHERE bus_id = ?`,
    [
      bus.busNumber,
      bus.name,
      bus.operator,
      bus.busType,
      bus.isAC ? 1 : 0,
      bus.seatCategory,
      bus.totalSeats,
      bus.rating,
      bus.amenities,
      bus.image,
      id,
    ]
  );
  if (result.affectedRows === 0) throw notFound('Bus not found.');
  return getBus(id);
}

export async function deleteBus(idOrCode) {
  const id = requireCode('bus', idOrCode, 'bus');
  const [schedules] = await pool.query(
    'SELECT COUNT(*) AS total FROM schedules WHERE bus_id = ?',
    [id]
  );
  if (Number(schedules[0].total) > 0) {
    throw conflict('This bus is assigned to schedules and cannot be deleted.');
  }
  const [result] = await pool.query('DELETE FROM buses WHERE bus_id = ?', [id]);
  if (result.affectedRows === 0) throw notFound('Bus not found.');
  return { deleted: true };
}

// ---------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------
export async function listRoutes({ search, source, destination } = {}) {
  const where = [];
  const params = [];
  if (search) {
    where.push('(source LIKE ? OR destination LIKE ?)');
    const term = `%${String(search).trim()}%`;
    params.push(term, term);
  }
  if (source) {
    where.push('source = ?');
    params.push(String(source).trim());
  }
  if (destination) {
    where.push('destination = ?');
    params.push(String(destination).trim());
  }
  const [rows] = await pool.query(
    `SELECT * FROM routes ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY source ASC, destination ASC`,
    params
  );
  return rows.map(mapRoute);
}

export async function getRoute(idOrCode) {
  const id = requireCode('route', idOrCode, 'route');
  const [rows] = await pool.query('SELECT * FROM routes WHERE route_id = ?', [id]);
  if (rows.length === 0) throw notFound('Route not found.');
  return mapRoute(rows[0]);
}

function validateRouteInput(input) {
  const source = String(input.source || '').trim();
  const destination = String(input.destination || '').trim();
  if (source.length < 2 || destination.length < 2) {
    throw badRequest('Source and destination are required.');
  }
  if (source.toLowerCase() === destination.toLowerCase()) {
    throw badRequest('Source and destination must be different.');
  }
  const stops = Array.isArray(input.stops)
    ? input.stops.map((stop) => String(stop).trim()).filter(Boolean)
    : [];
  if (stops.length === 0) stops.push(source, destination);
  if (stops[0] !== source) stops.unshift(source);
  if (stops[stops.length - 1] !== destination) stops.push(destination);

  const distanceKm = Number(input.distanceKm ?? 0);
  if (!Number.isFinite(distanceKm) || distanceKm < 0) {
    throw badRequest('Distance must be zero or greater.');
  }

  return {
    source,
    destination,
    stops: JSON.stringify(stops),
    distanceKm,
    estimatedDuration: String(input.estimatedDuration || '0h 00m').trim(),
  };
}

export async function createRoute(input) {
  const route = validateRouteInput(input);
  const [result] = await pool.query(
    `INSERT INTO routes (source, destination, stops, distance_km, estimated_duration)
     VALUES (?, ?, ?, ?, ?)`,
    [
      route.source,
      route.destination,
      route.stops,
      route.distanceKm,
      route.estimatedDuration,
    ]
  );
  return getRoute(result.insertId);
}

export async function updateRoute(idOrCode, input) {
  const id = requireCode('route', idOrCode, 'route');
  const route = validateRouteInput(input);
  const [result] = await pool.query(
    `UPDATE routes SET source = ?, destination = ?, stops = ?,
       distance_km = ?, estimated_duration = ?
     WHERE route_id = ?`,
    [
      route.source,
      route.destination,
      route.stops,
      route.distanceKm,
      route.estimatedDuration,
      id,
    ]
  );
  if (result.affectedRows === 0) throw notFound('Route not found.');
  return getRoute(id);
}

export async function deleteRoute(idOrCode) {
  const id = requireCode('route', idOrCode, 'route');
  const [schedules] = await pool.query(
    'SELECT COUNT(*) AS total FROM schedules WHERE route_id = ?',
    [id]
  );
  if (Number(schedules[0].total) > 0) {
    throw conflict('This route is used by schedules and cannot be deleted.');
  }
  const [result] = await pool.query('DELETE FROM routes WHERE route_id = ?', [id]);
  if (result.affectedRows === 0) throw notFound('Route not found.');
  return { deleted: true };
}

// ---------------------------------------------------------------------
// Schedules
// ---------------------------------------------------------------------
const SCHEDULE_SELECT = `
  SELECT
    s.*,
    b.bus_name,
    b.bus_number,
    b.operator,
    b.bus_type,
    b.total_seats,
    r.source,
    r.destination,
    COALESCE(p.booked_seats, 0) AS booked_seats,
    GREATEST(b.total_seats - COALESCE(p.booked_seats, 0), 0) AS available_seats,
    COALESCE(w.waiting_count, 0) AS waiting_count
  FROM schedules s
  JOIN buses b ON b.bus_id = s.bus_id
  JOIN routes r ON r.route_id = s.route_id
  LEFT JOIN (
    SELECT pax.schedule_id, COUNT(*) AS booked_seats
    FROM passengers pax
    JOIN bookings bk ON bk.booking_id = pax.booking_id
    WHERE bk.status = 'active' AND pax.seat_number IS NOT NULL
    GROUP BY pax.schedule_id
  ) p ON p.schedule_id = s.schedule_id
  LEFT JOIN (
    SELECT schedule_id, COUNT(*) AS waiting_count
    FROM waiting_list
    WHERE status = 'waiting'
    GROUP BY schedule_id
  ) w ON w.schedule_id = s.schedule_id
`;

export function decorateScheduleRow(row) {
  return {
    ...mapSchedule(row),
    availableSeats: Number(row.available_seats ?? 0),
    bookedSeats: Number(row.booked_seats ?? 0),
    waitingCount: Number(row.waiting_count ?? 0),
    busName: row.bus_name,
    operator: row.operator,
    busType: row.bus_type,
    source: row.source,
    destination: row.destination,
    totalSeats: Number(row.total_seats ?? 0),
  };
}

export async function listSchedules(filters = {}) {
  const where = [];
  const params = [];

  if (filters.source) {
    where.push('r.source = ?');
    params.push(String(filters.source).trim());
  }
  if (filters.destination) {
    where.push('r.destination = ?');
    params.push(String(filters.destination).trim());
  }
  if (filters.date) {
    const date = toDateOnly(filters.date);
    if (!date) throw badRequest('Invalid journey date.');
    where.push('s.journey_date = ?');
    params.push(date);
  }
  if (filters.busId) {
    where.push('s.bus_id = ?');
    params.push(requireCode('bus', filters.busId, 'bus'));
  }
  if (filters.routeId) {
    where.push('s.route_id = ?');
    params.push(requireCode('route', filters.routeId, 'route'));
  }
  if (filters.status) {
    if (!SCHEDULE_STATUSES.includes(filters.status)) {
      throw badRequest('Invalid schedule status.');
    }
    where.push('s.status = ?');
    params.push(filters.status);
  }

  const [rows] = await pool.query(
    `${SCHEDULE_SELECT}
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY s.journey_date ASC, s.departure_time ASC`,
    params
  );
  return rows.map(decorateScheduleRow);
}

export async function getSchedule(idOrCode) {
  const id = requireCode('schedule', idOrCode, 'schedule');
  const [rows] = await pool.query(`${SCHEDULE_SELECT} WHERE s.schedule_id = ?`, [id]);
  if (rows.length === 0) throw notFound('Schedule not found.');
  return decorateScheduleRow(rows[0]);
}

/**
 * Occupied seat labels for every schedule, without passenger details. This
 * lets a customer's seat map and seat counts stay accurate even though
 * /bootstrap only returns that customer's own bookings.
 */
export async function listSeatOccupancy() {
  const [rows] = await pool.query(
    `SELECT p.schedule_id, p.seat_number
     FROM passengers p
     JOIN bookings bk ON bk.booking_id = p.booking_id
     WHERE bk.status = 'active'
       AND p.seat_number IS NOT NULL
     ORDER BY p.schedule_id, p.seat_number`
  );

  const occupancy = {};
  for (const row of rows) {
    const scheduleId = formatCode('schedule', row.schedule_id);
    if (!occupancy[scheduleId]) occupancy[scheduleId] = [];
    occupancy[scheduleId].push(row.seat_number);
  }
  return occupancy;
}

export async function getSeatAvailability(idOrCode) {
  const id = requireCode('schedule', idOrCode, 'schedule');
  const [scheduleRows] = await pool.query(
    `SELECT s.*, b.total_seats, b.bus_name, b.operator, b.bus_type, b.is_ac,
            b.seat_category, b.amenities, b.rating, b.image_url,
            r.source, r.destination, r.stops,
            COALESCE(w.waiting_count, 0) AS waiting_count
     FROM schedules s
     JOIN buses b ON b.bus_id = s.bus_id
     JOIN routes r ON r.route_id = s.route_id
     LEFT JOIN (
       SELECT schedule_id, COUNT(*) AS waiting_count
       FROM waiting_list WHERE status = 'waiting' GROUP BY schedule_id
     ) w ON w.schedule_id = s.schedule_id
     WHERE s.schedule_id = ?`,
    [id]
  );
  if (scheduleRows.length === 0) throw notFound('Schedule not found.');

  const row = scheduleRows[0];
  const [seatRows] = await pool.query(
    `SELECT p.seat_number
     FROM passengers p
     JOIN bookings bk ON bk.booking_id = p.booking_id
     WHERE p.schedule_id = ?
       AND bk.status = 'active'
       AND p.seat_number IS NOT NULL
     ORDER BY p.seat_number`,
    [id]
  );

  const bookedSeatNumbers = seatRows.map((seat) => seat.seat_number);
  const totalSeats = Number(row.total_seats);

  return {
    schedule: decorateScheduleRow({ ...row, booked_seats: bookedSeatNumbers.length, available_seats: totalSeats - bookedSeatNumbers.length }),
    bus: {
      id: formatCode('bus', row.bus_id),
      totalSeats,
      name: row.bus_name,
      operator: row.operator,
      busType: row.bus_type,
      isAC: Boolean(row.is_ac),
      seatCategory: row.seat_category,
      amenities: asArray(row.amenities),
      rating: Number(row.rating),
      image: row.image_url || '',
    },
    bookedSeatNumbers,
    bookedSeats: bookedSeatNumbers.length,
    availableSeats: Math.max(0, totalSeats - bookedSeatNumbers.length),
    allSeats: generateSeatNumbers(totalSeats),
    waitingCount: Number(row.waiting_count),
  };
}

function validateScheduleInput(input) {
  const busId = requireCode('bus', input.busId, 'bus');
  const routeId = requireCode('route', input.routeId, 'route');
  const journeyDate = toDateOnly(input.journeyDate);
  if (!journeyDate) throw badRequest('Journey date is required.');
  const departureTime = toSqlTime(input.departureTime);
  const arrivalTime = toSqlTime(input.arrivalTime);
  const fare = Number(input.fare);
  if (!Number.isFinite(fare) || fare < 0) {
    throw badRequest('Fare must be zero or greater.');
  }
  const status = input.status || 'Scheduled';
  if (!SCHEDULE_STATUSES.includes(status)) throw badRequest('Invalid schedule status.');

  return { busId, routeId, journeyDate, departureTime, arrivalTime, fare, status };
}

export async function createSchedule(input) {
  const schedule = validateScheduleInput(input);
  const [result] = await pool.query(
    `INSERT INTO schedules
      (bus_id, route_id, journey_date, departure_time, arrival_time, fare, status)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      schedule.busId,
      schedule.routeId,
      schedule.journeyDate,
      schedule.departureTime,
      schedule.arrivalTime,
      schedule.fare,
      schedule.status,
    ]
  );
  return getSchedule(result.insertId);
}

export async function updateSchedule(idOrCode, input) {
  const id = requireCode('schedule', idOrCode, 'schedule');
  const schedule = validateScheduleInput(input);

  const [existingRows] = await pool.query(
    'SELECT bus_id, route_id FROM schedules WHERE schedule_id = ?',
    [id]
  );
  if (existingRows.length === 0) throw notFound('Schedule not found.');

  const [active] = await pool.query(
    `SELECT COUNT(*) AS total FROM bookings
     WHERE schedule_id = ? AND status = 'active'`,
    [id]
  );

  if (Number(active[0].total) > 0) {
    if (Number(existingRows[0].bus_id) !== schedule.busId) {
      throw conflict('Cannot change the bus while the trip has active bookings.');
    }
    if (Number(existingRows[0].route_id) !== schedule.routeId) {
      throw conflict('Cannot change the route while the trip has active bookings.');
    }
  }

  await pool.query(
    `UPDATE schedules SET bus_id = ?, route_id = ?, journey_date = ?,
       departure_time = ?, arrival_time = ?, fare = ?, status = ?
     WHERE schedule_id = ?`,
    [
      schedule.busId,
      schedule.routeId,
      schedule.journeyDate,
      schedule.departureTime,
      schedule.arrivalTime,
      schedule.fare,
      schedule.status,
      id,
    ]
  );
  return getSchedule(id);
}

export async function deleteSchedule(idOrCode) {
  const id = requireCode('schedule', idOrCode, 'schedule');
  const [bookings] = await pool.query(
    'SELECT COUNT(*) AS total FROM bookings WHERE schedule_id = ?',
    [id]
  );
  if (Number(bookings[0].total) > 0) {
    throw conflict('This schedule has bookings and cannot be deleted.');
  }
  const [result] = await pool.query('DELETE FROM schedules WHERE schedule_id = ?', [id]);
  if (result.affectedRows === 0) throw notFound('Schedule not found.');
  return { deleted: true };
}
