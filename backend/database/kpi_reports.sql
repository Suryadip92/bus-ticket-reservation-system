-- =====================================================================
-- BusGo - KPI report queries (read-only)
-- ---------------------------------------------------------------------
-- Eight business KPIs with a one/two-line interpretation under each query.
-- These are the SQL definitions of the numbers the admin dashboard and
-- the README report describe. Run in MySQL Workbench or feed them to a
-- reporting user (busgo_report) which only holds SELECT + EXECUTE.
-- =====================================================================

USE busgo_db;

-- ---------------------------------------------------------------------
-- KPI 1. Revenue funnel: gross collected, refunds and net revenue.
-- Interpretation: net revenue is what the operator keeps after refunds;
-- the refund ratio shows how much gross sales is lost to cancellations.
-- ---------------------------------------------------------------------
SELECT
  COALESCE(SUM(CASE WHEN status = 'success'  THEN amount ELSE 0 END), 0) AS gross_collected,
  (SELECT COALESCE(SUM(refund_amount), 0) FROM refunds)                   AS refunded_amount,
  COALESCE(SUM(CASE WHEN status = 'success'  THEN amount ELSE 0 END), 0)
    - (SELECT COALESCE(SUM(refund_amount), 0) FROM refunds)               AS net_revenue,
  ROUND(
    (SELECT COALESCE(SUM(refund_amount), 0) FROM refunds)
    / NULLIF(SUM(CASE WHEN status = 'success' THEN amount ELSE 0 END), 0) * 100,
    2
  ) AS refund_ratio_pct
FROM payments;

-- ---------------------------------------------------------------------
-- KPI 2. Booking funnel and cancellation rate.
-- Interpretation: a high cancellation rate on a corridor means revenue
-- is being booked and then lost, so it deserves a policy or schedule fix.
-- ---------------------------------------------------------------------
SELECT
  COUNT(*)                                                   AS total_bookings,
  SUM(CASE WHEN status = 'active'    THEN 1 ELSE 0 END)      AS confirmed_bookings,
  SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END)      AS cancelled_bookings,
  ROUND(
    SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END)
    / NULLIF(COUNT(*), 0) * 100, 2
  ) AS cancellation_rate_pct,
  ROUND(
    SUM(CASE WHEN status = 'active' THEN total_fare ELSE 0 END)
    / NULLIF(SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END), 0), 2
  ) AS average_confirmed_fare
FROM bookings;

-- ---------------------------------------------------------------------
-- KPI 3. Fleet occupancy: sold seats / offered seats across all trips.
-- Interpretation: occupancy below ~50% means capacity is underused and
-- fares or frequency on weak corridors should be reviewed.
-- ---------------------------------------------------------------------
SELECT
  SUM(total_seats)   AS offered_seats,
  SUM(booked_seats)  AS sold_seats,
  ROUND(SUM(booked_seats) / NULLIF(SUM(total_seats), 0) * 100, 2)
    AS fleet_occupancy_pct,
  ROUND(AVG(occupancy_pct), 2) AS average_trip_occupancy_pct,
  COUNT(*) AS dated_trips
FROM (
  SELECT total_seats, booked_seats,
         booked_seats / NULLIF(total_seats, 0) * 100 AS occupancy_pct
  FROM vw_schedule_availability
) trip_load;

-- ---------------------------------------------------------------------
-- KPI 4. Route performance: revenue, bookings and average load factor.
-- Interpretation: the top corridor by net revenue is the one to protect
-- with better buses; the bottom corridor may need promotion or pruning.
-- ---------------------------------------------------------------------
SELECT
  r.source,
  r.destination,
  COUNT(DISTINCT s.schedule_id)                                AS dated_trips,
  COUNT(DISTINCT bk.booking_id)                                AS bookings,
  COALESCE(SUM(CASE WHEN bk.status = 'active' THEN bk.total_fare ELSE 0 END), 0)
    AS gross_revenue,
  COALESCE((
    SELECT SUM(rf.refund_amount)
    FROM refunds rf
    JOIN bookings b2  ON b2.booking_id = rf.booking_id
    JOIN schedules s2 ON s2.schedule_id = b2.schedule_id
    WHERE s2.route_id = r.route_id
  ), 0) AS refunded_amount,
  ROUND(
    COALESCE(SUM(CASE WHEN bk.status = 'active' THEN bk.total_fare ELSE 0 END), 0)
    / NULLIF(COUNT(DISTINCT s.schedule_id), 0), 2
  ) AS revenue_per_trip
FROM routes r
LEFT JOIN schedules s ON s.route_id = r.route_id
LEFT JOIN bookings bk ON bk.schedule_id = s.schedule_id
GROUP BY r.route_id, r.source, r.destination
ORDER BY gross_revenue DESC;

-- ---------------------------------------------------------------------
-- KPI 5. Waiting-list pressure: demand that could not be served.
-- Interpretation: any trip with a queue is a candidate for a bigger bus
-- or an extra departure; confirmed entries should drop out of the queue.
-- ---------------------------------------------------------------------
SELECT
  schedule_id,
  journey_date,
  source,
  destination,
  total_seats,
  booked_seats,
  available_seats,
  waiting_count
FROM vw_schedule_availability
WHERE waiting_count > 0
   OR available_seats = 0
ORDER BY waiting_count DESC, available_seats, journey_date;

-- ---------------------------------------------------------------------
-- KPI 6. Customer loyalty: share of customers with repeat bookings.
-- Interpretation: repeat share above ~30% signals healthy retention;
-- a low share means most revenue comes from one-off buyers.
-- ---------------------------------------------------------------------
WITH per_customer AS (
  SELECT user_id, COUNT(*) AS bookings
  FROM bookings
  WHERE status = 'active'
  GROUP BY user_id
)
SELECT
  COUNT(*)                                             AS customers_with_bookings,
  SUM(CASE WHEN bookings >= 2 THEN 1 ELSE 0 END)       AS repeat_customers,
  ROUND(
    SUM(CASE WHEN bookings >= 2 THEN 1 ELSE 0 END)
    / NULLIF(COUNT(*), 0) * 100, 2
  ) AS repeat_customer_pct,
  ROUND(AVG(bookings), 2)                              AS average_bookings_per_customer
FROM per_customer;

-- ---------------------------------------------------------------------
-- KPI 7. Refund leakage by corridor.
-- Interpretation: the corridor with the highest refunded amount is where
-- the cancellation policy or schedule reliability costs the most money.
-- ---------------------------------------------------------------------
SELECT
  r.source,
  r.destination,
  COUNT(rf.refund_id)                         AS refunds,
  ROUND(COALESCE(SUM(rf.refund_amount), 0), 2) AS refunded_amount,
  ROUND(COALESCE(AVG(rf.refund_percentage), 0), 2) AS average_refund_pct
FROM routes r
LEFT JOIN schedules s ON s.route_id = r.route_id
LEFT JOIN bookings bk ON bk.schedule_id = s.schedule_id
LEFT JOIN refunds rf  ON rf.booking_id = bk.booking_id
GROUP BY r.route_id, r.source, r.destination
ORDER BY refunded_amount DESC;

-- ---------------------------------------------------------------------
-- KPI 8. Daily sales and cumulative collections (from vw_daily_sales).
-- Interpretation: tracks day-by-day payment inflow versus refunds so
-- management can spot demand spikes and slow sales days early.
-- ---------------------------------------------------------------------
SELECT
  sale_date,
  payment_count,
  collected,
  refunded,
  (collected - refunded) AS net_daily_sales,
  SUM(collected) OVER (ORDER BY sale_date) AS cumulative_collected
FROM vw_daily_sales
ORDER BY sale_date ASC;
