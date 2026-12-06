-- =====================================================================
-- BusGo - reporting views
-- =====================================================================

USE busgo_db;

-- Live seat availability per dated trip.
CREATE OR REPLACE VIEW vw_schedule_availability AS
SELECT
  s.schedule_id,
  s.bus_id,
  s.route_id,
  s.journey_date,
  s.departure_time,
  s.arrival_time,
  s.fare,
  s.status AS schedule_status,
  b.bus_number,
  b.bus_name,
  b.operator,
  b.bus_type,
  b.is_ac,
  b.seat_category,
  b.total_seats,
  b.rating,
  b.amenities,
  b.image_url,
  r.source,
  r.destination,
  r.stops,
  r.distance_km,
  r.estimated_duration,
  COALESCE(p.booked_seats, 0) AS booked_seats,
  GREATEST(b.total_seats - COALESCE(p.booked_seats, 0), 0) AS available_seats,
  COALESCE(w.waiting_count, 0) AS waiting_count
FROM schedules s
JOIN buses b  ON b.bus_id = s.bus_id
JOIN routes r ON r.route_id = s.route_id
LEFT JOIN (
  SELECT pax.schedule_id, COUNT(*) AS booked_seats
  FROM passengers pax
  JOIN bookings bk ON bk.booking_id = pax.booking_id
  WHERE bk.status = 'active'
    AND pax.seat_number IS NOT NULL
  GROUP BY pax.schedule_id
) p ON p.schedule_id = s.schedule_id
LEFT JOIN (
  SELECT schedule_id, COUNT(*) AS waiting_count
  FROM waiting_list
  WHERE status = 'waiting'
  GROUP BY schedule_id
) w ON w.schedule_id = s.schedule_id;

-- One row per booking with user, trip, passenger count and latest payment.
CREATE OR REPLACE VIEW vw_booking_summary AS
SELECT
  bk.booking_id,
  bk.pnr,
  bk.user_id,
  u.full_name AS user_name,
  u.email AS user_email,
  u.phone AS user_phone,
  bk.schedule_id,
  s.journey_date,
  s.departure_time,
  s.arrival_time,
  s.fare,
  b.bus_id,
  b.bus_number,
  b.bus_name,
  b.operator,
  r.route_id,
  r.source,
  r.destination,
  bk.total_fare,
  bk.booking_date,
  bk.status AS booking_status,
  bk.seat_numbers,
  COALESCE(p.passenger_count, 0) AS passenger_count,
  pay.payment_id,
  pay.payment_status,
  pay.payment_method,
  pay.payment_amount,
  w.waiting_id,
  w.position AS waiting_position,
  w.status AS waiting_status,
  w.assigned_seats
FROM bookings bk
JOIN users u ON u.user_id = bk.user_id
JOIN schedules s ON s.schedule_id = bk.schedule_id
JOIN buses b ON b.bus_id = s.bus_id
JOIN routes r ON r.route_id = s.route_id
LEFT JOIN (
  SELECT booking_id, COUNT(*) AS passenger_count
  FROM passengers
  GROUP BY booking_id
) p ON p.booking_id = bk.booking_id
LEFT JOIN (
  SELECT p1.booking_id, p1.payment_id, p1.status AS payment_status,
         p1.method AS payment_method, p1.amount AS payment_amount
  FROM payments p1
  JOIN (
    SELECT booking_id, MAX(payment_id) AS latest_payment_id
    FROM payments
    GROUP BY booking_id
  ) latest
    ON latest.booking_id = p1.booking_id
   AND latest.latest_payment_id = p1.payment_id
) pay ON pay.booking_id = bk.booking_id
LEFT JOIN waiting_list w ON w.booking_id = bk.booking_id;

-- Revenue and refunds grouped by corridor.
CREATE OR REPLACE VIEW vw_revenue_by_route AS
SELECT
  r.route_id,
  r.source,
  r.destination,
  COUNT(DISTINCT bk.booking_id) AS total_bookings,
  COALESCE(SUM(CASE WHEN bk.status = 'active' THEN bk.total_fare ELSE 0 END), 0)
    AS gross_revenue,
  COALESCE((
    SELECT SUM(rf.refund_amount)
    FROM refunds rf
    JOIN bookings b2 ON b2.booking_id = rf.booking_id
    JOIN schedules s2 ON s2.schedule_id = b2.schedule_id
    WHERE s2.route_id = r.route_id
  ), 0) AS refunded_amount
FROM routes r
LEFT JOIN schedules s ON s.route_id = r.route_id
LEFT JOIN bookings bk ON bk.schedule_id = s.schedule_id
GROUP BY r.route_id, r.source, r.destination;

-- FIFO waiting-list queue with live availability.
CREATE OR REPLACE VIEW vw_waiting_list_queue AS
SELECT
  w.waiting_id,
  w.booking_id,
  bk.pnr,
  w.schedule_id,
  s.journey_date,
  s.departure_time,
  r.source,
  r.destination,
  b.bus_name,
  b.total_seats,
  w.passenger_name,
  w.passenger_phone,
  w.passenger_email,
  w.requested_seats,
  w.position,
  w.status,
  w.assigned_seats,
  w.joined_at,
  COALESCE(p.booked_seats, 0) AS booked_seats,
  GREATEST(b.total_seats - COALESCE(p.booked_seats, 0), 0) AS available_seats
FROM waiting_list w
JOIN bookings bk ON bk.booking_id = w.booking_id
JOIN schedules s ON s.schedule_id = w.schedule_id
JOIN buses b ON b.bus_id = s.bus_id
JOIN routes r ON r.route_id = s.route_id
LEFT JOIN (
  SELECT pax.schedule_id, COUNT(*) AS booked_seats
  FROM passengers pax
  JOIN bookings b3 ON b3.booking_id = pax.booking_id
  WHERE b3.status = 'active'
    AND pax.seat_number IS NOT NULL
  GROUP BY pax.schedule_id
) p ON p.schedule_id = w.schedule_id;

-- Daily collections for dashboards.
CREATE OR REPLACE VIEW vw_daily_sales AS
SELECT
  DATE(paid_at) AS sale_date,
  COUNT(*) AS payment_count,
  COALESCE(SUM(CASE WHEN status = 'success' THEN amount ELSE 0 END), 0) AS collected,
  COALESCE(SUM(CASE WHEN status = 'refunded' THEN amount ELSE 0 END), 0) AS refunded
FROM payments
GROUP BY DATE(paid_at);
