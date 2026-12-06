-- =====================================================================
-- BusGo - assignment query workbook (read-only)
-- ---------------------------------------------------------------------
-- 21 numbered SELECT statements that exercise the SQL features required
-- by the DBMS assignment: INNER/LEFT/SELF joins, GROUP BY/HAVING,
-- nested and correlated subqueries, CASE, date functions, window
-- functions (ROW_NUMBER, RANK, running total) and the booking,
-- cancellation, refund, revenue and occupancy reports.
--
-- Every statement starts with a comment describing what it demonstrates.
-- Run the whole file in MySQL Workbench, or copy one query at a time.
-- The file is read-only and safe to re-run.
-- =====================================================================

USE busgo_db;

-- ---------------------------------------------------------------------
-- Q01. INNER JOIN - confirmed bookings with customer, trip and corridor.
-- ---------------------------------------------------------------------
SELECT bk.booking_id,
       bk.pnr,
       u.full_name        AS customer,
       s.journey_date,
       s.departure_time,
       r.source,
       r.destination,
       b.bus_name,
       bk.total_fare,
       bk.passenger_count
FROM bookings bk
JOIN users u      ON u.user_id = bk.user_id
JOIN schedules s  ON s.schedule_id = bk.schedule_id
JOIN routes r     ON r.route_id = s.route_id
JOIN buses b      ON b.bus_id = s.bus_id
WHERE bk.status = 'active'
ORDER BY s.journey_date, s.departure_time, bk.pnr;

-- ---------------------------------------------------------------------
-- Q02. LEFT JOIN - every dated trip, including trips with no bookings.
-- ---------------------------------------------------------------------
SELECT s.schedule_id,
       s.journey_date,
       r.source,
       r.destination,
       b.bus_name,
       COUNT(bk.booking_id) AS bookings,
       COALESCE(SUM(CASE WHEN bk.status = 'active' THEN bk.total_fare ELSE 0 END), 0)
         AS confirmed_revenue
FROM schedules s
JOIN routes r      ON r.route_id = s.route_id
JOIN buses b       ON b.bus_id = s.bus_id
LEFT JOIN bookings bk ON bk.schedule_id = s.schedule_id
GROUP BY s.schedule_id, s.journey_date, r.source, r.destination, b.bus_name
ORDER BY s.journey_date, s.schedule_id;

-- ---------------------------------------------------------------------
-- Q03. SELF JOIN - valid two-leg connecting routes through a hub city.
-- ---------------------------------------------------------------------
SELECT r1.route_id        AS first_leg_id,
       r1.source          AS origin_city,
       r1.destination     AS transfer_hub,
       r2.route_id        AS second_leg_id,
       r2.destination     AS final_destination,
       ROUND(r1.distance_km + r2.distance_km, 2) AS combined_distance_km
FROM routes r1
JOIN routes r2
  ON r1.destination = r2.source
 AND r1.source <> r2.destination
ORDER BY origin_city, transfer_hub, final_destination;

-- ---------------------------------------------------------------------
-- Q04. GROUP BY + HAVING - corridors with more than one confirmed booking
--      and at least 1,000 in confirmed revenue.
-- ---------------------------------------------------------------------
SELECT r.source,
       r.destination,
       COUNT(DISTINCT bk.booking_id) AS confirmed_bookings,
       SUM(bk.total_fare)            AS confirmed_revenue
FROM routes r
JOIN schedules s ON s.route_id = r.route_id
JOIN bookings bk ON bk.schedule_id = s.schedule_id
WHERE bk.status = 'active'
GROUP BY r.route_id, r.source, r.destination
HAVING COUNT(DISTINCT bk.booking_id) > 1
   AND SUM(bk.total_fare) >= 1000
ORDER BY confirmed_revenue DESC;

-- ---------------------------------------------------------------------
-- Q05. Nested subquery - bookings priced above the overall average fare.
-- ---------------------------------------------------------------------
SELECT bk.booking_id,
       bk.pnr,
       bk.total_fare,
       (SELECT ROUND(AVG(total_fare), 2) FROM bookings) AS average_fare
FROM bookings bk
WHERE bk.total_fare > (SELECT AVG(total_fare) FROM bookings)
ORDER BY bk.total_fare DESC;

-- ---------------------------------------------------------------------
-- Q06. Correlated subquery - the most expensive trip on each corridor.
-- ---------------------------------------------------------------------
SELECT s.schedule_id,
       r.source,
       r.destination,
       s.journey_date,
       s.fare
FROM schedules s
JOIN routes r ON r.route_id = s.route_id
WHERE s.fare = (
  SELECT MAX(s2.fare)
  FROM schedules s2
  WHERE s2.route_id = s.route_id
)
ORDER BY s.fare DESC;

-- ---------------------------------------------------------------------
-- Q07. CASE expression - bucket bookings by ticket value.
-- ---------------------------------------------------------------------
SELECT CASE
         WHEN bk.total_fare >= 2000 THEN 'High value'
         WHEN bk.total_fare >= 500  THEN 'Standard'
         ELSE 'Low value'
       END AS fare_band,
       COUNT(*)                              AS bookings,
       ROUND(AVG(bk.total_fare), 2)          AS average_fare,
       ROUND(SUM(bk.total_fare), 2)          AS total_fare
FROM bookings bk
GROUP BY fare_band
ORDER BY total_fare DESC;

-- ---------------------------------------------------------------------
-- Q08. Date functions - monthly booking volume and lead time.
-- ---------------------------------------------------------------------
SELECT DATE_FORMAT(bk.booking_date, '%Y-%m')            AS booking_month,
       DAYNAME(bk.booking_date)                        AS booking_weekday,
       COUNT(*)                                        AS bookings,
       ROUND(AVG(DATEDIFF(s.journey_date, DATE(bk.booking_date))), 1)
         AS avg_days_before_journey
FROM bookings bk
JOIN schedules s ON s.schedule_id = bk.schedule_id
GROUP BY booking_month, booking_weekday
ORDER BY booking_month, booking_weekday;

-- ---------------------------------------------------------------------
-- Q09. ROW_NUMBER() - rank bookings by fare inside each dated trip.
-- ---------------------------------------------------------------------
SELECT bk.schedule_id,
       bk.booking_id,
       bk.pnr,
       bk.total_fare,
       ROW_NUMBER() OVER (
         PARTITION BY bk.schedule_id
         ORDER BY bk.total_fare DESC, bk.booking_id
       ) AS fare_rank_in_trip
FROM bookings bk
WHERE bk.status = 'active'
ORDER BY bk.schedule_id, fare_rank_in_trip;

-- ---------------------------------------------------------------------
-- Q10. RANK() - rank routes by confirmed net revenue.
-- ---------------------------------------------------------------------
WITH route_revenue AS (
  SELECT r.route_id,
         r.source,
         r.destination,
         COUNT(DISTINCT bk.booking_id) AS total_bookings,
         COALESCE(SUM(CASE WHEN bk.status = 'active'
                           THEN bk.total_fare ELSE 0 END), 0) AS gross_revenue,
         COALESCE((
           SELECT SUM(rf.refund_amount)
           FROM refunds rf
           JOIN bookings b2  ON b2.booking_id = rf.booking_id
           JOIN schedules s2 ON s2.schedule_id = b2.schedule_id
           WHERE s2.route_id = r.route_id
         ), 0) AS refunded_amount
  FROM routes r
  LEFT JOIN schedules s ON s.route_id = r.route_id
  LEFT JOIN bookings bk ON bk.schedule_id = s.schedule_id
  GROUP BY r.route_id, r.source, r.destination
)
SELECT route_id,
       source,
       destination,
       total_bookings,
       gross_revenue,
       refunded_amount,
       (gross_revenue - refunded_amount) AS net_revenue,
       RANK() OVER (ORDER BY (gross_revenue - refunded_amount) DESC) AS revenue_rank
FROM route_revenue
ORDER BY revenue_rank, source, destination;

-- ---------------------------------------------------------------------
-- Q11. Window running total - cumulative daily revenue by sale_date.
-- ---------------------------------------------------------------------
WITH daily AS (
  SELECT DATE(paid_at) AS sale_date,
         COUNT(*) AS payment_count,
         SUM(CASE WHEN status = 'success' THEN amount ELSE 0 END) AS daily_revenue
  FROM payments
  GROUP BY DATE(paid_at)
)
SELECT sale_date,
       payment_count,
       daily_revenue,
       SUM(daily_revenue) OVER (ORDER BY sale_date) AS cumulative_daily_revenue
FROM daily
ORDER BY sale_date;

-- ---------------------------------------------------------------------
-- Q12. Revenue report by corridor - gross, refunded and net revenue.
-- ---------------------------------------------------------------------
SELECT r.route_id,
       r.source,
       r.destination,
       COUNT(DISTINCT bk.booking_id) AS total_bookings,
       COALESCE(SUM(CASE WHEN bk.status = 'active'
                         THEN bk.total_fare ELSE 0 END), 0) AS gross_revenue,
       COALESCE((
         SELECT SUM(rf.refund_amount)
         FROM refunds rf
         JOIN bookings b2   ON b2.booking_id = rf.booking_id
         JOIN schedules s2  ON s2.schedule_id = b2.schedule_id
         WHERE s2.route_id = r.route_id
       ), 0) AS refunded_amount,
       COALESCE(SUM(CASE WHEN bk.status = 'active'
                         THEN bk.total_fare ELSE 0 END), 0)
         - COALESCE((
             SELECT SUM(rf.refund_amount)
             FROM refunds rf
             JOIN bookings b2   ON b2.booking_id = rf.booking_id
             JOIN schedules s2  ON s2.schedule_id = b2.schedule_id
             WHERE s2.route_id = r.route_id
           ), 0) AS net_revenue
FROM routes r
LEFT JOIN schedules s ON s.route_id = r.route_id
LEFT JOIN bookings bk ON bk.schedule_id = s.schedule_id
GROUP BY r.route_id, r.source, r.destination
ORDER BY net_revenue DESC;

-- ---------------------------------------------------------------------
-- Q13. Cancellation rate by corridor.
-- ---------------------------------------------------------------------
SELECT r.source,
       r.destination,
       COUNT(bk.booking_id) AS all_bookings,
       SUM(CASE WHEN bk.status = 'cancelled' THEN 1 ELSE 0 END) AS cancellations,
       ROUND(
         SUM(CASE WHEN bk.status = 'cancelled' THEN 1 ELSE 0 END)
         / NULLIF(COUNT(bk.booking_id), 0) * 100, 2
       ) AS cancellation_rate_pct
FROM routes r
JOIN schedules s ON s.route_id = r.route_id
LEFT JOIN bookings bk ON bk.schedule_id = s.schedule_id
GROUP BY r.route_id, r.source, r.destination
ORDER BY cancellation_rate_pct DESC;

-- ---------------------------------------------------------------------
-- Q14. Occupancy by dated trip, computed from live seat assignments.
-- ---------------------------------------------------------------------
SELECT schedule_id,
       journey_date,
       source,
       destination,
       bus_name,
       total_seats,
       booked_seats,
       available_seats,
       ROUND(booked_seats / total_seats * 100, 2) AS occupancy_pct,
       waiting_count
FROM vw_schedule_availability
ORDER BY occupancy_pct DESC, journey_date;

-- ---------------------------------------------------------------------
-- Q15. Derived column check - stored passenger_count vs live COUNT(*).
--      A correct dataset returns zero rows.
-- ---------------------------------------------------------------------
SELECT bk.booking_id,
       bk.pnr,
       bk.passenger_count AS stored_count,
       COUNT(p.passenger_id) AS actual_count
FROM bookings bk
LEFT JOIN passengers p ON p.booking_id = bk.booking_id
GROUP BY bk.booking_id, bk.pnr, bk.passenger_count
HAVING bk.passenger_count <> COUNT(p.passenger_id);

-- ---------------------------------------------------------------------
-- Q16. FIFO waiting queue with current availability.
-- ---------------------------------------------------------------------
SELECT waiting_id,
       pnr,
       passenger_name,
       schedule_id,
       journey_date,
       source,
       destination,
       position,
       requested_seats,
       status,
       booked_seats,
       available_seats
FROM vw_waiting_list_queue
ORDER BY schedule_id, position;

-- ---------------------------------------------------------------------
-- Q17. Payment method mix and success ratio.
-- ---------------------------------------------------------------------
SELECT method,
       COUNT(*) AS payments,
       SUM(CASE WHEN status = 'success'  THEN 1 ELSE 0 END) AS successful,
       SUM(CASE WHEN status = 'refunded' THEN 1 ELSE 0 END) AS refunded,
       ROUND(SUM(CASE WHEN status = 'success' THEN amount ELSE 0 END), 2)
         AS collected_amount
FROM payments
GROUP BY method
ORDER BY collected_amount DESC;

-- ---------------------------------------------------------------------
-- Q18. Top customers by confirmed spend (LEFT JOIN keeps zero-spend users).
-- ---------------------------------------------------------------------
SELECT u.user_id,
       u.full_name,
       u.city,
       COUNT(bk.booking_id) AS confirmed_bookings,
       COALESCE(SUM(bk.total_fare), 0) AS confirmed_spend
FROM users u
LEFT JOIN bookings bk
  ON bk.user_id = u.user_id
 AND bk.status = 'active'
WHERE u.role = 'user'
GROUP BY u.user_id, u.full_name, u.city
ORDER BY confirmed_spend DESC, u.full_name
LIMIT 10;

-- ---------------------------------------------------------------------
-- Q19. Refund distribution - how refund bands are used.
-- ---------------------------------------------------------------------
SELECT refund_percentage,
       COUNT(*) AS refunds,
       ROUND(SUM(refund_amount), 2) AS total_refunded,
       ROUND(AVG(hours_before_departure), 1) AS avg_hours_before_departure
FROM refunds
GROUP BY refund_percentage
ORDER BY refund_percentage DESC;

-- ---------------------------------------------------------------------
-- Q20. Audit trail - latest commercial changes captured by triggers.
-- ---------------------------------------------------------------------
SELECT audit_id,
       table_name,
       `action`,
       record_id,
       changed_by,
       changed_at,
       note
FROM audit_log
ORDER BY audit_id DESC
LIMIT 25;

-- ---------------------------------------------------------------------
-- Q21. Bus fleet utilization ranking - rank buses by booked-seat ratio.
-- ---------------------------------------------------------------------
WITH bus_load AS (
  SELECT v.bus_id,
         v.bus_name,
         SUM(v.total_seats) AS scheduled_capacity,
         SUM(v.booked_seats) AS booked_seats
  FROM vw_schedule_availability v
  GROUP BY v.bus_id, v.bus_name
)
SELECT bus_id,
       bus_name,
       scheduled_capacity,
       booked_seats,
       ROUND(booked_seats / NULLIF(scheduled_capacity, 0) * 100, 2) AS occupancy_pct,
       RANK() OVER (ORDER BY booked_seats / NULLIF(scheduled_capacity, 0) DESC) AS occupancy_rank
FROM bus_load
ORDER BY occupancy_rank, bus_name;
