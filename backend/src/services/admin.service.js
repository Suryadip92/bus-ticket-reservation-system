import { pool } from '../config/database.js';
import { badRequest } from '../utils/errors.js';
import { requireCode } from '../utils/ids.js';
import { mapUser } from '../utils/mappers.js';
import { toDateOnly } from '../utils/time.js';
import {
  listBookings,
  listPayments,
  listRefunds,
  listWaitingList,
} from './booking.service.js';
import { listBuses, listRoutes, listSchedules } from './catalog.service.js';

export async function getAdminStats() {
  const [rows] = await pool.query(`
    SELECT
      (SELECT COUNT(*) FROM users) AS users,
      (SELECT COUNT(*) FROM buses) AS buses,
      (SELECT COUNT(*) FROM routes) AS routes,
      (SELECT COUNT(*) FROM schedules) AS schedules,
      (SELECT COUNT(*) FROM schedules WHERE status = 'Scheduled') AS upcoming_trips,
      (SELECT COUNT(*) FROM bookings) AS bookings,
      (SELECT COUNT(*) FROM bookings WHERE status = 'active') AS active_bookings,
      (SELECT COUNT(*) FROM bookings WHERE status = 'cancelled') AS cancelled_bookings,
      (SELECT COUNT(*) FROM passengers) AS passengers,
      (SELECT COUNT(*) FROM waiting_list WHERE status = 'waiting') AS waiting_entries,
      (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE status = 'success') AS gross_revenue,
      (SELECT COALESCE(SUM(refund_amount), 0) FROM refunds) AS refunded_amount,
      (SELECT COALESCE(SUM(booked_seats), 0) FROM vw_schedule_availability) AS sold_seats,
      (SELECT COALESCE(SUM(total_seats), 0) FROM vw_schedule_availability) AS offered_seats,
      (SELECT ROUND(
         SUM(booked_seats) / NULLIF(SUM(total_seats), 0) * 100, 2
       ) FROM vw_schedule_availability) AS occupancy_rate,
      (SELECT ROUND(
         SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END)
         / NULLIF(COUNT(*), 0) * 100, 2
       ) FROM bookings) AS cancellation_rate,
      (SELECT ROUND(
         (SELECT COALESCE(SUM(refund_amount), 0) FROM refunds)
         / NULLIF(SUM(CASE WHEN status = 'success' THEN amount ELSE 0 END), 0) * 100,
         2
       ) FROM payments) AS refund_ratio
  `);

  const stats = rows[0];
  return {
    users: Number(stats.users),
    buses: Number(stats.buses),
    routes: Number(stats.routes),
    schedules: Number(stats.schedules),
    upcomingTrips: Number(stats.upcoming_trips),
    bookings: Number(stats.bookings),
    activeBookings: Number(stats.active_bookings),
    cancelledBookings: Number(stats.cancelled_bookings),
    passengers: Number(stats.passengers),
    waitingEntries: Number(stats.waiting_entries),
    grossRevenue: Number(stats.gross_revenue),
    refundedAmount: Number(stats.refunded_amount),
    netRevenue: Number(stats.gross_revenue) - Number(stats.refunded_amount),
    soldSeats: Number(stats.sold_seats),
    offeredSeats: Number(stats.offered_seats),
    occupancyRate: Number(stats.occupancy_rate || 0),
    cancellationRate: Number(stats.cancellation_rate || 0),
    refundRatio: Number(stats.refund_ratio || 0),
  };
}

export async function getAdminReport({ startDate, endDate, routeId } = {}) {
  const where = [];
  const params = [];

  if (startDate) {
    const date = toDateOnly(startDate);
    if (!date) throw badRequest('Invalid start date.');
    where.push('s.journey_date >= ?');
    params.push(date);
  }
  if (endDate) {
    const date = toDateOnly(endDate);
    if (!date) throw badRequest('Invalid end date.');
    where.push('s.journey_date <= ?');
    params.push(date);
  }
  const routeFilter = routeId && routeId !== 'ALL' ? requireCode('route', routeId, 'route') : null;
  if (routeFilter) {
    where.push('s.route_id = ?');
    params.push(routeFilter);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const [dailyRows] = await pool.query(
    `SELECT
       s.journey_date AS date,
       COUNT(DISTINCT bk.booking_id) AS bookings,
       COALESCE(SUM(CASE WHEN bk.status = 'active' THEN 1 ELSE 0 END), 0) AS confirmed,
       COALESCE(SUM(CASE WHEN bk.status = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancellations,
       COALESCE(SUM(CASE WHEN bk.status = 'active' THEN bk.total_fare ELSE 0 END), 0) AS revenue
     FROM schedules s
     LEFT JOIN bookings bk ON bk.schedule_id = s.schedule_id
     ${whereSql}
     GROUP BY s.journey_date
     ORDER BY s.journey_date ASC`,
    params
  );

  const [routeRows] = await pool.query(
    `SELECT
       r.route_id, r.source, r.destination,
       COUNT(DISTINCT s.schedule_id) AS trips,
       COUNT(DISTINCT bk.booking_id) AS bookings,
       COALESCE(SUM(CASE WHEN bk.status = 'active' THEN 1 ELSE 0 END), 0) AS confirmed,
       COALESCE(SUM(CASE WHEN bk.status = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancellations,
       ROUND(
         COALESCE(SUM(CASE WHEN bk.status = 'cancelled' THEN 1 ELSE 0 END), 0)
         / NULLIF(COUNT(DISTINCT bk.booking_id), 0) * 100,
         1
       ) AS cancellation_rate,
       COALESCE(SUM(CASE WHEN bk.status = 'active' THEN bk.total_fare ELSE 0 END), 0) AS revenue
     FROM routes r
     LEFT JOIN schedules s ON s.route_id = r.route_id
     LEFT JOIN bookings bk ON bk.schedule_id = s.schedule_id
     ${whereSql}
     GROUP BY r.route_id, r.source, r.destination
     ORDER BY revenue DESC, r.source ASC`,
    params
  );

  const [occupancyRows] = await pool.query(
    `SELECT
       s.route_id,
       s.source,
       s.destination,
       COUNT(*) AS schedules_count,
       COALESCE(SUM(s.total_seats), 0) AS total_capacity,
       COALESCE(SUM(s.booked_seats), 0) AS booked_seats,
       ROUND(
         COALESCE(SUM(s.booked_seats), 0) / NULLIF(SUM(s.total_seats), 0) * 100,
         1
       ) AS occupancy_pct
     FROM vw_schedule_availability s
     ${whereSql}
     GROUP BY s.route_id, s.source, s.destination
     ORDER BY occupancy_pct DESC, s.source ASC`,
    params
  );

  const [monthlyRows] = await pool.query(
    `SELECT
       DATE_FORMAT(bk.booking_date, '%Y-%m') AS month_key,
       DATE_FORMAT(bk.booking_date, '%b %y') AS month_label,
       COUNT(*) AS bookings,
       SUM(CASE WHEN bk.status = 'active' THEN 1 ELSE 0 END) AS confirmed,
       SUM(CASE WHEN bk.status = 'cancelled' THEN 1 ELSE 0 END) AS cancellations,
       ROUND(
         SUM(CASE WHEN bk.status = 'cancelled' THEN 1 ELSE 0 END)
         / NULLIF(COUNT(*), 0) * 100,
         1
       ) AS cancellation_rate,
       COALESCE(SUM(CASE WHEN bk.status = 'active' THEN bk.total_fare ELSE 0 END), 0) AS revenue
     FROM bookings bk
     JOIN schedules s ON s.schedule_id = bk.schedule_id
     ${whereSql}
     GROUP BY month_key, month_label
     ORDER BY month_key ASC`,
    params
  );

  const [stationRows] = await pool.query(
    `SELECT
       station,
       SUM(departures) AS departures,
       SUM(arrivals) AS arrivals,
       SUM(departures) + SUM(arrivals) AS total_movements,
       SUM(passenger_volume) AS passenger_volume
     FROM (
       SELECT
         r.source AS station,
         COUNT(DISTINCT s.schedule_id) AS departures,
         0 AS arrivals,
         COALESCE(SUM(CASE WHEN bk.status = 'active' THEN bk.passenger_count ELSE 0 END), 0) AS passenger_volume
       FROM schedules s
       JOIN routes r ON r.route_id = s.route_id
       LEFT JOIN bookings bk ON bk.schedule_id = s.schedule_id
       ${whereSql}
       GROUP BY r.source
       UNION ALL
       SELECT
         r.destination AS station,
         0 AS departures,
         COUNT(DISTINCT s.schedule_id) AS arrivals,
         COALESCE(SUM(CASE WHEN bk.status = 'active' THEN bk.passenger_count ELSE 0 END), 0) AS passenger_volume
       FROM schedules s
       JOIN routes r ON r.route_id = s.route_id
       LEFT JOIN bookings bk ON bk.schedule_id = s.schedule_id
       ${whereSql}
       GROUP BY r.destination
     ) hub
     GROUP BY station
     ORDER BY passenger_volume DESC, total_movements DESC, station ASC`,
    [...params, ...params]
  );

  const daily = dailyRows.map((row) => ({
    date: row.date,
    bookings: Number(row.bookings),
    confirmed: Number(row.confirmed),
    cancellations: Number(row.cancellations),
    revenue: Number(row.revenue),
  }));

  const routes = routeRows.map((row) => ({
    routeId: `RT-${String(row.route_id).padStart(2, '0')}`,
    source: row.source,
    destination: row.destination,
    trips: Number(row.trips),
    bookings: Number(row.bookings),
    confirmed: Number(row.confirmed),
    cancellations: Number(row.cancellations),
    cancellationRate: Number(row.cancellation_rate || 0),
    revenue: Number(row.revenue),
  }));

  const routeOccupancy = occupancyRows.map((row) => ({
    routeId: `RT-${String(row.route_id).padStart(2, '0')}`,
    corridor: `${row.source} → ${row.destination}`,
    shortLabel: `${row.source.slice(0, 3)}–${row.destination.slice(0, 3)}`,
    schedulesCount: Number(row.schedules_count),
    totalCapacity: Number(row.total_capacity),
    bookedSeats: Number(row.booked_seats),
    occupancyPct: Number(row.occupancy_pct || 0),
  }));

  const monthly = monthlyRows.map((row) => ({
    monthKey: row.month_key,
    month: row.month_label,
    bookings: Number(row.bookings),
    confirmed: Number(row.confirmed),
    cancellations: Number(row.cancellations),
    cancellationRate: Number(row.cancellation_rate || 0),
    revenue: Number(row.revenue),
  }));

  const busiestStations = stationRows.map((row) => ({
    station: row.station,
    departures: Number(row.departures),
    arrivals: Number(row.arrivals),
    totalMovements: Number(row.total_movements),
    passengerVolume: Number(row.passenger_volume),
  }));

  const totals = daily.reduce(
    (accumulator, row) => ({
      bookings: accumulator.bookings + row.bookings,
      confirmed: accumulator.confirmed + row.confirmed,
      cancellations: accumulator.cancellations + row.cancellations,
      revenue: accumulator.revenue + row.revenue,
    }),
    { bookings: 0, confirmed: 0, cancellations: 0, revenue: 0 }
  );

  const avgOccupancy =
    routeOccupancy.length > 0
      ? Math.round(
          (routeOccupancy.reduce((sum, r) => sum + r.occupancyPct, 0) /
            routeOccupancy.length) *
            10
        ) / 10
      : 0;

  const overallCancelRate =
    totals.bookings > 0
      ? Math.round((totals.cancellations / totals.bookings) * 1000) / 10
      : 0;

  return {
    range: { startDate: startDate || null, endDate: endDate || null },
    totals,
    summary: {
      avgOccupancy,
      overallCancelRate,
      totalScheduleRevenue: totals.revenue,
      matchingSchedules: routeOccupancy.reduce((sum, r) => sum + r.schedulesCount, 0),
    },
    daily,
    monthly,
    routes,
    routeOccupancy,
    busiestStations,
  };
}

export async function exportSnapshot(user) {
  const [buses, routes, schedules, bookings, payments, refunds, waitingList, users] =
    await Promise.all([
      listBuses(),
      listRoutes(),
      listSchedules(),
      listBookings({ user, scope: 'all' }),
      listPayments({ user }),
      listRefunds({ user }),
      listWaitingList({ user }),
      pool.query(
        `SELECT user_id, full_name, email, phone, city, role, created_at
         FROM users ORDER BY user_id`
      ),
    ]);

  return {
    exportedAt: new Date().toISOString(),
    users: users[0].map(mapUser),
    buses,
    routes,
    schedules,
    bookings,
    payments,
    refunds,
    waitingList,
  };
}
