-- =====================================================================
-- BusGo - read-only verification queries
-- Run after busgo_full_setup.sql (or after the safe migration).
-- Every statement is a SELECT, so the file can be re-run freely.
-- =====================================================================

USE busgo_db;

SELECT 'base tables (9 domain + audit_log = 10)' AS check_name;
SELECT COUNT(*) AS table_count
FROM information_schema.tables
WHERE table_schema = 'busgo_db'
  AND table_type = 'BASE TABLE';

SELECT table_name, table_rows
FROM information_schema.tables
WHERE table_schema = 'busgo_db'
  AND table_type = 'BASE TABLE'
ORDER BY table_name;

SELECT 'object inventory' AS check_name;
SELECT
  (SELECT COUNT(*) FROM information_schema.views
   WHERE table_schema = 'busgo_db') AS views,
  (SELECT COUNT(*) FROM information_schema.triggers
   WHERE trigger_schema = 'busgo_db') AS triggers,
  (SELECT COUNT(*) FROM information_schema.routines
   WHERE routine_schema = 'busgo_db') AS routines,
  (SELECT COUNT(*) FROM information_schema.table_constraints
   WHERE constraint_schema = 'busgo_db'
     AND constraint_type = 'FOREIGN KEY') AS foreign_keys,
  (SELECT COUNT(*) FROM information_schema.table_constraints
   WHERE constraint_schema = 'busgo_db'
     AND constraint_type = 'CHECK') AS check_constraints;

SELECT 'seed counts (bookings must be 50+)' AS check_name;
SELECT 'users' AS entity, COUNT(*) AS total FROM users
UNION ALL SELECT 'buses', COUNT(*) FROM buses
UNION ALL SELECT 'routes', COUNT(*) FROM routes
UNION ALL SELECT 'schedules', COUNT(*) FROM schedules
UNION ALL SELECT 'bookings', COUNT(*) FROM bookings
UNION ALL SELECT 'passengers', COUNT(*) FROM passengers
UNION ALL SELECT 'payments', COUNT(*) FROM payments
UNION ALL SELECT 'refunds', COUNT(*) FROM refunds
UNION ALL SELECT 'waiting_list', COUNT(*) FROM waiting_list
UNION ALL SELECT 'audit_log', COUNT(*) FROM audit_log;

SELECT 'derived passenger_count mismatches (must be 0)' AS check_name;
SELECT bk.booking_id, bk.pnr, bk.passenger_count AS stored_count,
       COUNT(p.passenger_id) AS actual_count
FROM bookings bk
LEFT JOIN passengers p ON p.booking_id = bk.booking_id
GROUP BY bk.booking_id, bk.pnr, bk.passenger_count
HAVING bk.passenger_count <> COUNT(p.passenger_id);

SELECT 'sold-out trip availability' AS check_name;
SELECT schedule_id, bus_name, total_seats, booked_seats, available_seats, waiting_count
FROM vw_schedule_availability
WHERE schedule_id = 4;

SELECT 'waiting queue' AS check_name;
SELECT waiting_id, pnr, passenger_name, position, status, assigned_seats
FROM vw_waiting_list_queue
ORDER BY schedule_id, position;

SELECT 'duplicate active seats (must return 0 rows)' AS check_name;
SELECT schedule_id, seat_number, COUNT(*) AS duplicates
FROM passengers
WHERE seat_number IS NOT NULL
GROUP BY schedule_id, seat_number
HAVING COUNT(*) > 1;

SELECT 'overbooked trips (must return 0 rows)' AS check_name;
SELECT s.schedule_id, b.total_seats, COUNT(p.passenger_id) AS booked_seats
FROM schedules s
JOIN buses b ON b.bus_id = s.bus_id
LEFT JOIN passengers p ON p.schedule_id = s.schedule_id
LEFT JOIN bookings bk
  ON bk.booking_id = p.booking_id
 AND bk.status = 'active'
WHERE p.seat_number IS NOT NULL
GROUP BY s.schedule_id, b.total_seats
HAVING COUNT(p.passenger_id) > b.total_seats;

SELECT 'payments without a booking (must return 0 rows)' AS check_name;
SELECT p.payment_id
FROM payments p
LEFT JOIN bookings bk ON bk.booking_id = p.booking_id
WHERE bk.booking_id IS NULL;

SELECT 'refunds attached to active bookings (must return 0 rows)' AS check_name;
SELECT rf.refund_id
FROM refunds rf
JOIN bookings bk ON bk.booking_id = rf.booking_id
WHERE bk.status <> 'cancelled';

SELECT 'refund policy check' AS check_name;
SELECT fn_refund_percentage(30) AS over_24h,
       fn_refund_percentage(18) AS between_12_24h,
       fn_refund_percentage(6)  AS between_4_12h,
       fn_refund_percentage(2)  AS under_4h;

SELECT 'latest audit trail entries' AS check_name;
SELECT audit_id, table_name, `action`, record_id, changed_by, changed_at, note
FROM audit_log
ORDER BY audit_id DESC
LIMIT 10;

SELECT 'passenger/schedule mismatches (must return 0 rows)' AS check_name;
SELECT p.passenger_id, p.booking_id, p.schedule_id AS passenger_schedule, bk.schedule_id AS booking_schedule
FROM passengers p
JOIN bookings bk ON bk.booking_id = p.booking_id
WHERE p.schedule_id <> bk.schedule_id;

SELECT 'current user roles and grants' AS check_name;
SELECT CURRENT_USER() AS active_user, CURRENT_ROLE() AS active_roles;
SHOW GRANTS FOR CURRENT_USER();

SELECT 'KPI snapshot' AS check_name;
SELECT
  (SELECT COUNT(*) FROM bookings WHERE status = 'active') AS confirmed_bookings,
  (SELECT COUNT(*) FROM bookings WHERE status = 'cancelled') AS cancelled_bookings,
  (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE status = 'success') AS gross_revenue,
  (SELECT COALESCE(SUM(refund_amount), 0) FROM refunds) AS refunded_amount,
  (SELECT COALESCE(SUM(booked_seats), 0) FROM vw_schedule_availability) AS sold_seats,
  (SELECT COALESCE(SUM(total_seats), 0) FROM vw_schedule_availability) AS offered_seats;
