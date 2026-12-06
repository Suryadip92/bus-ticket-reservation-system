-- =====================================================================
-- BusGo - stored functions and procedures
-- These are safe to run from MySQL Workbench and complement the Node
-- service layer (which owns the request-level ACID transactions).
--
-- Transaction ownership strategy:
--   * Express API requests run inside Node's withTransaction() and do
--     not invoke sp_cancel_booking or sp_promote_waiting_manual inside
--     an outer transaction.
--   * sp_cancel_booking and sp_promote_waiting_manual are top-level
--     routines that own their own START TRANSACTION / COMMIT / ROLLBACK
--     boundary; callers must not wrap them inside an outer transaction.
-- =====================================================================

USE busgo_db;

DROP PROCEDURE IF EXISTS sp_cancel_booking;
DROP PROCEDURE IF EXISTS sp_refund_quote;
DROP PROCEDURE IF EXISTS sp_schedule_availability;
DROP PROCEDURE IF EXISTS sp_waiting_queue;
DROP PROCEDURE IF EXISTS sp_promote_waiting_manual;
DROP PROCEDURE IF EXISTS sp_monthly_revenue;
DROP FUNCTION IF EXISTS fn_refund_percentage;

DELIMITER $$

-- Demo refund bands: >24h 90%, 12-24h 75%, 4-12h 50%, <4h 0%.
CREATE FUNCTION fn_refund_percentage(p_hours DECIMAL(10,2))
RETURNS DECIMAL(5,2)
DETERMINISTIC
BEGIN
  DECLARE v_pct DECIMAL(5,2) DEFAULT 0;

  IF p_hours > 24 THEN
    SET v_pct = 90;
  ELSEIF p_hours >= 12 THEN
    SET v_pct = 75;
  ELSEIF p_hours >= 4 THEN
    SET v_pct = 50;
  ELSE
    SET v_pct = 0;
  END IF;

  RETURN v_pct;
END$$

CREATE PROCEDURE sp_refund_quote(
  IN  p_fare   DECIMAL(10,2),
  IN  p_hours  DECIMAL(10,2),
  OUT p_pct    DECIMAL(5,2),
  OUT p_amount DECIMAL(10,2)
)
BEGIN
  -- Reject NULL/negative inputs instead of silently producing a quote.
  IF p_fare IS NULL OR p_fare < 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Refund quote rejected: fare must be zero or greater';
  END IF;

  IF p_hours IS NULL OR p_hours < 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Refund quote rejected: hours must be zero or greater';
  END IF;

  SET p_pct = fn_refund_percentage(p_hours);
  SET p_amount = ROUND(p_fare * p_pct / 100, 2);
END$$

-- Cancel a booking, release its seats and write the refund row.
-- Waiting-list promotion is performed by the API transaction (and the
-- manual helper below) so both paths remain explicit.
CREATE PROCEDURE sp_cancel_booking(
  IN  p_booking_id  INT UNSIGNED,
  IN  p_cancel_at   DATETIME,
  OUT p_pct         DECIMAL(5,2),
  OUT p_amount      DECIMAL(10,2)
)
BEGIN
  DECLARE v_status VARCHAR(20);
  DECLARE v_fare DECIMAL(10,2);
  DECLARE v_journey DATE;
  DECLARE v_departure TIME;
  DECLARE v_hours DECIMAL(10,2);
  DECLARE v_payment_id INT UNSIGNED;
  DECLARE v_passenger VARCHAR(120);

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

  SELECT bk.status, bk.total_fare, s.journey_date, s.departure_time
    INTO v_status, v_fare, v_journey, v_departure
  FROM bookings bk
  JOIN schedules s ON s.schedule_id = bk.schedule_id
  WHERE bk.booking_id = p_booking_id
  FOR UPDATE;

  IF v_status IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Booking does not exist';
  END IF;

  IF v_status = 'cancelled' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Booking is already cancelled';
  END IF;

  SET v_hours = GREATEST(
    TIMESTAMPDIFF(MINUTE, p_cancel_at, TIMESTAMP(v_journey, v_departure)) / 60,
    0
  );
  SET p_pct = fn_refund_percentage(v_hours);
  SET p_amount = ROUND(v_fare * p_pct / 100, 2);

  UPDATE bookings SET status = 'cancelled' WHERE booking_id = p_booking_id;

  -- Release active seat assignments; passenger rows remain for the manifest.
  UPDATE passengers
  SET seat_number = NULL
  WHERE booking_id = p_booking_id
    AND seat_number IS NOT NULL;

  UPDATE payments
  SET status = 'refunded'
  WHERE booking_id = p_booking_id
    AND status = 'success';

  SELECT payment_id INTO v_payment_id
  FROM payments
  WHERE booking_id = p_booking_id
  ORDER BY payment_id DESC
  LIMIT 1;

  SELECT full_name INTO v_passenger
  FROM passengers
  WHERE booking_id = p_booking_id
  ORDER BY passenger_id
  LIMIT 1;

  INSERT INTO refunds (
    booking_id, payment_id, passenger_name, original_fare, cancelled_at,
    hours_before_departure, refund_percentage, refund_amount, status
  ) VALUES (
    p_booking_id, v_payment_id, COALESCE(v_passenger, 'Passenger'), v_fare,
    p_cancel_at, v_hours, p_pct, p_amount, 'processed'
  );

  COMMIT;
END$$

CREATE PROCEDURE sp_schedule_availability(IN p_schedule_id INT UNSIGNED)
BEGIN
  SELECT *
  FROM vw_schedule_availability
  WHERE schedule_id = p_schedule_id;
END$$

CREATE PROCEDURE sp_waiting_queue(IN p_schedule_id INT UNSIGNED)
BEGIN
  SELECT *
  FROM vw_waiting_list_queue
  WHERE schedule_id = p_schedule_id
  ORDER BY position ASC;
END$$

-- Manual FIFO promotion helper for Workbench demos.
-- p_seat_csv is a comma separated list such as '1A,1B'.
-- Owns its own top-level transaction; do not call inside an outer tx.
CREATE PROCEDURE sp_promote_waiting_manual(
  IN p_waiting_id INT UNSIGNED,
  IN p_seat_csv  VARCHAR(100)
)
BEGIN
  DECLARE v_booking_id INT UNSIGNED;
  DECLARE v_schedule_id INT UNSIGNED;
  DECLARE v_requested SMALLINT UNSIGNED;
  DECLARE v_status VARCHAR(20);
  DECLARE v_booking_status VARCHAR(20);
  DECLARE v_schedule_status VARCHAR(20);
  DECLARE v_json JSON;

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  -- Without an explicit transaction the FOR UPDATE lock below would be
  -- released immediately and the seat checks would not be atomic.
  START TRANSACTION;

  SELECT w.booking_id, w.schedule_id, w.requested_seats, w.status,
         bk.status, s.status
    INTO v_booking_id, v_schedule_id, v_requested, v_status,
         v_booking_status, v_schedule_status
  FROM waiting_list w
  JOIN bookings bk ON bk.booking_id = w.booking_id
  JOIN schedules s ON s.schedule_id = w.schedule_id
  WHERE w.waiting_id = p_waiting_id
  FOR UPDATE;

  IF v_status IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Waiting entry does not exist';
  END IF;

  IF v_status <> 'waiting' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Waiting entry is not active';
  END IF;

  IF v_booking_status <> 'active' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Parent booking is cancelled';
  END IF;

  IF v_schedule_status <> 'Scheduled' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only scheduled trips can be promoted';
  END IF;

  IF p_seat_csv IS NULL OR TRIM(p_seat_csv) = '' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Provide at least one seat';
  END IF;

  SET v_json = CAST(
    CONCAT('["', REPLACE(REPLACE(TRIM(p_seat_csv), ' ', ''), ',', '","'), '"]')
    AS JSON
  );

  IF JSON_LENGTH(v_json) <> v_requested THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Seat count must equal the requested seat count';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM JSON_TABLE(v_json, '$[*]' COLUMNS (
      seat VARCHAR(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci PATH '$'
    )) jt
    JOIN passengers p
      ON p.schedule_id = v_schedule_id
     AND p.seat_number = jt.seat
    JOIN bookings bk
      ON bk.booking_id = p.booking_id
     AND bk.status = 'active'
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'One or more seats are occupied';
  END IF;

  UPDATE waiting_list
  SET status = 'confirmed', assigned_seats = v_json
  WHERE waiting_id = p_waiting_id;

  UPDATE bookings
  SET seat_numbers = v_json
  WHERE booking_id = v_booking_id;

  UPDATE passengers p
  JOIN (
    SELECT passenger_id,
           ROW_NUMBER() OVER (ORDER BY passenger_id) AS rn
    FROM passengers
    WHERE booking_id = v_booking_id
  ) x ON x.passenger_id = p.passenger_id
  JOIN (
    SELECT seat, ord
    FROM JSON_TABLE(
      v_json,
      '$[*]' COLUMNS (
        ord  FOR ORDINALITY,
        seat VARCHAR(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci PATH '$'
      )
    ) jt
  ) s ON s.ord = x.rn
  SET p.seat_number = s.seat;

  -- Compact the remaining queue so positions stay 1, 2, 3 ...
  UPDATE waiting_list w
  JOIN (
    SELECT waiting_id,
           ROW_NUMBER() OVER (ORDER BY position, waiting_id) AS rn
    FROM waiting_list
    WHERE schedule_id = v_schedule_id
      AND status = 'waiting'
  ) q ON q.waiting_id = w.waiting_id
  SET w.position = q.rn;

  COMMIT;
END$$

CREATE PROCEDURE sp_monthly_revenue(IN p_year SMALLINT)
BEGIN
  SELECT
    DATE_FORMAT(paid_at, '%Y-%m') AS month,
    COUNT(*) AS payment_count,
    COALESCE(SUM(CASE WHEN status = 'success'  THEN amount ELSE 0 END), 0) AS collected,
    COALESCE(SUM(CASE WHEN status = 'refunded' THEN amount ELSE 0 END), 0) AS refunded
  FROM payments
  WHERE YEAR(paid_at) = p_year
  GROUP BY DATE_FORMAT(paid_at, '%Y-%m')
  ORDER BY month;
END$$

DELIMITER ;
