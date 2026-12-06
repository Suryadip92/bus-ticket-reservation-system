#!/usr/bin/env node
/**
 * Assignment-level verification for busgo_db.
 *
 * Checks structure (tables, keys, constraints, triggers, routines, views),
 * seed volume, referential consistency, the derived passenger counter,
 * seat capacity, payments/refunds and the sold-out + waiting-list scenario.
 * Read-only. Exits with code 1 when an expectation fails.
 */
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const connection = await mysql.createConnection({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'busgo_app',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'busgo_db',
  multipleStatements: false,
  allowPublicKeyRetrieval: true,
});

const DOMAIN_TABLES = [
  'bookings',
  'buses',
  'passengers',
  'payments',
  'refunds',
  'routes',
  'schedules',
  'users',
  'waiting_list',
];

const MINIMUM_SEED = {
  users: 20,
  buses: 15,
  routes: 15,
  schedules: 30,
  bookings: 55,
  passengers: 100,
  payments: 55,
  refunds: 4,
  waiting_list: 2,
};

const REQUIRED_UNIQUE_KEYS = [
  'uq_users_email',
  'uq_buses_number',
  'uq_routes_corridor',
  'uq_schedules_bus_slot',
  'uq_bookings_pnr',
  'uq_passengers_schedule_seat',
  'uq_payments_ref',
];

const REQUIRED_VIEWS = [
  'vw_schedule_availability',
  'vw_booking_summary',
  'vw_revenue_by_route',
  'vw_waiting_list_queue',
  'vw_daily_sales',
];

const REQUIRED_TRIGGERS = [
  'trg_passengers_after_insert',
  'trg_passengers_after_update',
  'trg_passengers_after_delete',
  'trg_bookings_after_insert',
  'trg_bookings_after_update',
  'trg_bookings_after_delete',
  'trg_payments_after_insert',
  'trg_payments_after_update',
  'trg_refunds_after_insert',
  'trg_waiting_after_insert',
  'trg_waiting_after_update',
];

let failures = 0;

function check(label, condition, detail = '') {
  const status = condition ? 'PASS' : 'FAIL';
  console.log(`  [${status}] ${label}${detail ? ` - ${detail}` : ''}`);
  if (!condition) failures += 1;
}

async function scalar(sql, params = []) {
  const [rows] = await connection.query(sql, params);
  return Number(Object.values(rows[0] ?? {})[0] ?? 0);
}

try {
  console.log('BusGo assignment verification\n');

  // -------------------------------------------------------------------
  // Structure
  // -------------------------------------------------------------------
  const [tableRows] = await connection.query(
    `SELECT table_name AS name FROM information_schema.tables
     WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE'
     ORDER BY table_name`
  );
  const tables = tableRows.map((row) => row.name);
  check(
    'Exactly 10 base tables (9 domain + audit_log)',
    tables.length === 10,
    `found ${tables.length}`
  );
  for (const table of [...DOMAIN_TABLES, 'audit_log']) {
    check(`Table ${table} exists`, tables.includes(table));
  }

  check(
    'bookings.passenger_count derived column exists',
    (await scalar(
      `SELECT COUNT(*) FROM information_schema.columns
       WHERE table_schema = DATABASE() AND table_name = 'bookings'
         AND column_name = 'passenger_count'`
    )) === 1
  );

  const [viewRows] = await connection.query(
    `SELECT table_name AS name FROM information_schema.views
     WHERE table_schema = DATABASE()`
  );
  const views = viewRows.map((row) => row.name);
  check('At least 5 views', views.length >= 5, `found ${views.length}`);
  for (const view of REQUIRED_VIEWS) {
    check(`View ${view} exists`, views.includes(view));
  }

  const fkCount = await scalar(
    `SELECT COUNT(*) FROM information_schema.table_constraints
     WHERE constraint_schema = DATABASE() AND constraint_type = 'FOREIGN KEY'`
  );
  check('At least 11 foreign keys', fkCount >= 11, `found ${fkCount}`);

  const checkCount = await scalar(
    `SELECT COUNT(*) FROM information_schema.table_constraints
     WHERE constraint_schema = DATABASE() AND constraint_type = 'CHECK'`
  );
  check('At least 17 CHECK constraints', checkCount >= 17, `found ${checkCount}`);

  const [uniqueRows] = await connection.query(
    `SELECT constraint_name AS name FROM information_schema.table_constraints
     WHERE constraint_schema = DATABASE() AND constraint_type = 'UNIQUE'`
  );
  const uniques = uniqueRows.map((row) => row.name);
  for (const key of REQUIRED_UNIQUE_KEYS) {
    check(`Unique key ${key} exists`, uniques.includes(key));
  }

  const [triggerRows] = await connection.query(
    `SELECT trigger_name AS name FROM information_schema.triggers
     WHERE trigger_schema = DATABASE()`
  );
  const triggerNames = triggerRows.map((row) => row.name);
  check(
    'At least 20 triggers',
    triggerNames.length >= 20,
    `found ${triggerNames.length}`
  );
  for (const trigger of REQUIRED_TRIGGERS) {
    check(`Trigger ${trigger} exists`, triggerNames.includes(trigger));
  }

  const routineCount = await scalar(
    `SELECT COUNT(*) FROM information_schema.routines WHERE routine_schema = DATABASE()`
  );
  check('At least 7 routines', routineCount >= 7, `found ${routineCount}`);

  // -------------------------------------------------------------------
  // Seed volume
  // -------------------------------------------------------------------
  for (const [table, minimum] of Object.entries(MINIMUM_SEED)) {
    const total = await scalar(`SELECT COUNT(*) FROM \`${table}\``);
    check(`Seed ${table} >= ${minimum}`, total >= minimum, `found ${total}`);
  }

  // -------------------------------------------------------------------
  // Data integrity
  // -------------------------------------------------------------------
  const duplicates = await scalar(
    `SELECT COUNT(*) FROM (
       SELECT schedule_id, seat_number
       FROM passengers
       WHERE seat_number IS NOT NULL
       GROUP BY schedule_id, seat_number
       HAVING COUNT(*) > 1
     ) d`
  );
  check('No duplicate active seat rows', duplicates === 0, `${duplicates} duplicate(s)`);

  const counterMismatches = await scalar(
    `SELECT COUNT(*) FROM (
       SELECT bk.booking_id
       FROM bookings bk
       LEFT JOIN passengers p ON p.booking_id = bk.booking_id
       GROUP BY bk.booking_id, bk.passenger_count
       HAVING bk.passenger_count <> COUNT(p.passenger_id)
     ) m`
  );
  check(
    'bookings.passenger_count matches passenger rows',
    counterMismatches === 0,
    `${counterMismatches} mismatch(es)`
  );

  const overbooked = await scalar(
    `SELECT COUNT(*) FROM (
       SELECT s.schedule_id
       FROM schedules s
       JOIN buses b ON b.bus_id = s.bus_id
       LEFT JOIN (
         SELECT p.schedule_id, COUNT(*) AS booked
         FROM passengers p
         JOIN bookings bk ON bk.booking_id = p.booking_id
         WHERE bk.status = 'active' AND p.seat_number IS NOT NULL
         GROUP BY p.schedule_id
       ) x ON x.schedule_id = s.schedule_id
       WHERE COALESCE(x.booked, 0) > b.total_seats
     ) o`
  );
  check('No trip is overbooked beyond bus capacity', overbooked === 0);

  const bookingsWithoutPayment = await scalar(
    `SELECT COUNT(*) FROM bookings bk
     WHERE NOT EXISTS (
       SELECT 1 FROM payments p WHERE p.booking_id = bk.booking_id
     )`
  );
  check(
    'Every booking has at least one payment row',
    bookingsWithoutPayment === 0,
    `${bookingsWithoutPayment} booking(s) missing`
  );

  const paymentsMatchingFare = await scalar(
    `SELECT COUNT(*) FROM (
       SELECT bk.booking_id
       FROM bookings bk
       JOIN payments p ON p.booking_id = bk.booking_id
       GROUP BY bk.booking_id, bk.total_fare
       HAVING ABS(MAX(p.amount) - bk.total_fare) > 0.01
     ) m`
  );
  check(
    'Payment amount matches booking total_fare',
    paymentsMatchingFare === 0,
    `${paymentsMatchingFare} mismatch(es)`
  );

  const refundsOnActive = await scalar(
    `SELECT COUNT(*) FROM refunds rf
     JOIN bookings bk ON bk.booking_id = rf.booking_id
     WHERE bk.status <> 'cancelled'`
  );
  check('Every refund belongs to a cancelled booking', refundsOnActive === 0);

  const refundCap = await scalar(
    `SELECT COUNT(*) FROM refunds WHERE refund_amount > original_fare`
  );
  check('No refund exceeds the original fare', refundCap === 0);

  const activeSeatSnapshot = await scalar(
    `SELECT COUNT(*) FROM bookings
     WHERE status = 'active'
       AND JSON_LENGTH(seat_numbers) > 0
       AND JSON_LENGTH(seat_numbers) <> passenger_count`
  );
  check(
    'Seated active bookings have matching seat snapshots',
    activeSeatSnapshot === 0,
    `${activeSeatSnapshot} mismatch(es)`
  );

  const passengerScheduleMismatches = await scalar(
    `SELECT COUNT(*) FROM passengers p
     JOIN bookings bk ON bk.booking_id = p.booking_id
     WHERE p.schedule_id <> bk.schedule_id`
  );
  check(
    'Passenger schedule_id matches parent booking schedule_id',
    passengerScheduleMismatches === 0,
    `${passengerScheduleMismatches} mismatch(es)`
  );

  const waitingScheduleMismatches = await scalar(
    `SELECT COUNT(*) FROM waiting_list w
     JOIN bookings bk ON bk.booking_id = w.booking_id
     WHERE w.schedule_id <> bk.schedule_id`
  );
  check(
    'Waiting-list schedule_id matches parent booking schedule_id',
    waitingScheduleMismatches === 0,
    `${waitingScheduleMismatches} mismatch(es)`
  );

  const refundPaymentMismatches = await scalar(
    `SELECT COUNT(*) FROM refunds rf
     JOIN payments p ON p.payment_id = rf.payment_id
     WHERE rf.booking_id <> p.booking_id`
  );
  check(
    'Refund payment_id belongs to the same booking',
    refundPaymentMismatches === 0,
    `${refundPaymentMismatches} mismatch(es)`
  );

  const waitingBookingsWithoutSeats = await scalar(
    `SELECT COUNT(*) FROM bookings bk
     JOIN waiting_list w ON w.booking_id = bk.booking_id
     WHERE bk.status = 'active'
       AND w.status = 'waiting'
       AND JSON_LENGTH(bk.seat_numbers) <> 0`
  );
  check(
    'Waiting-list bookings hold no confirmed seats',
    waitingBookingsWithoutSeats === 0,
    `${waitingBookingsWithoutSeats} mismatch(es)`
  );

  // -------------------------------------------------------------------
  // Least-privilege security check
  // -------------------------------------------------------------------
  const [grantRows] = await connection.query('SHOW GRANTS FOR CURRENT_USER()');
  const grantStrings = grantRows.map((row) => String(Object.values(row)[0] || ''));
  const hasExcessiveGrant = grantStrings.some((g) =>
    /\b(ALL PRIVILEGES|CREATE|ALTER|DROP|INDEX|GRANT OPTION)\b/i.test(g)
  );
  check(
    'Runtime DB account uses least privilege (no ALL PRIVILEGES / DDL)',
    !hasExcessiveGrant,
    hasExcessiveGrant ? grantStrings.join(' | ') : 'least-privilege verified'
  );

  // -------------------------------------------------------------------
  // Policy / demo scenarios
  // -------------------------------------------------------------------
  const [policy] = await connection.query(
    `SELECT fn_refund_percentage(30) AS a,
            fn_refund_percentage(18) AS b,
            fn_refund_percentage(6)  AS c,
            fn_refund_percentage(2)  AS d`
  );
  check(
    'Refund policy function returns 90/75/50/0',
    Number(policy[0].a) === 90 &&
      Number(policy[0].b) === 75 &&
      Number(policy[0].c) === 50 &&
      Number(policy[0].d) === 0
  );

  const [availability] = await connection.query(
    `SELECT available_seats, waiting_count
     FROM vw_schedule_availability WHERE schedule_id = 4`
  );
  check(
    'SCH-04 is sold out with at least 2 waiting entries',
    availability.length === 1 &&
      Number(availability[0].available_seats) === 0 &&
      Number(availability[0].waiting_count) >= 2
  );

  const queuePositions = await scalar(
    `SELECT COUNT(*) FROM (
       SELECT waiting_id,
              ROW_NUMBER() OVER (ORDER BY position) AS expected,
              position
       FROM waiting_list
       WHERE schedule_id = 4 AND status = 'waiting'
     ) q
     WHERE q.expected <> q.position`
  );
  check('SCH-04 waiting queue positions are contiguous', queuePositions === 0);

  console.log(
    `\n${failures === 0 ? 'All checks passed.' : `${failures} check(s) failed.`}`
  );
  if (failures > 0) process.exitCode = 1;
} catch (error) {
  console.error('\nVerification aborted:', error.message);
  process.exitCode = 1;
} finally {
  await connection.end();
}
