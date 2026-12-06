-- =====================================================================
-- BusGo - integrity, derived-value and audit triggers
-- Guards keep the invariants true even when rows are edited manually in
-- MySQL Workbench, not only through the Express API. The AFTER triggers
-- maintain bookings.passenger_count and write the audit_log trail.
-- =====================================================================

USE busgo_db;

DROP TRIGGER IF EXISTS trg_users_before_insert;
DROP TRIGGER IF EXISTS trg_users_before_update;
DROP TRIGGER IF EXISTS trg_bookings_before_insert;
DROP TRIGGER IF EXISTS trg_bookings_before_update;
DROP TRIGGER IF EXISTS trg_passengers_before_insert;
DROP TRIGGER IF EXISTS trg_passengers_before_update;
DROP TRIGGER IF EXISTS trg_payments_before_insert;
DROP TRIGGER IF EXISTS trg_refunds_before_insert;
DROP TRIGGER IF EXISTS trg_waiting_before_insert;
DROP TRIGGER IF EXISTS trg_waiting_before_update;

-- Derived-value triggers (bookings.passenger_count) ------------------
DROP TRIGGER IF EXISTS trg_passengers_after_insert;
DROP TRIGGER IF EXISTS trg_passengers_after_update;
DROP TRIGGER IF EXISTS trg_passengers_after_delete;

-- Audit triggers -----------------------------------------------------
DROP TRIGGER IF EXISTS trg_bookings_after_insert;
DROP TRIGGER IF EXISTS trg_bookings_after_update;
DROP TRIGGER IF EXISTS trg_bookings_after_delete;
DROP TRIGGER IF EXISTS trg_payments_after_insert;
DROP TRIGGER IF EXISTS trg_payments_after_update;
DROP TRIGGER IF EXISTS trg_refunds_after_insert;
DROP TRIGGER IF EXISTS trg_waiting_after_insert;
DROP TRIGGER IF EXISTS trg_waiting_after_update;

DELIMITER $$

-- Normalise e-mail addresses -----------------------------------------
CREATE TRIGGER trg_users_before_insert
BEFORE INSERT ON users
FOR EACH ROW
BEGIN
  SET NEW.email = LOWER(TRIM(NEW.email));
  SET NEW.full_name = TRIM(NEW.full_name);
END$$

CREATE TRIGGER trg_users_before_update
BEFORE UPDATE ON users
FOR EACH ROW
BEGIN
  SET NEW.email = LOWER(TRIM(NEW.email));
  SET NEW.full_name = TRIM(NEW.full_name);
END$$

-- A booking may only be opened against a scheduled trip ---------------
CREATE TRIGGER trg_bookings_before_insert
BEFORE INSERT ON bookings
FOR EACH ROW
BEGIN
  DECLARE v_schedule_status VARCHAR(20);

  SELECT status INTO v_schedule_status
  FROM schedules
  WHERE schedule_id = NEW.schedule_id;

  IF v_schedule_status IS NULL THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Booking rejected: schedule does not exist';
  END IF;

  IF v_schedule_status <> 'Scheduled' THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Booking rejected: schedule is not open for sale';
  END IF;
END$$

CREATE TRIGGER trg_bookings_before_update
BEFORE UPDATE ON bookings
FOR EACH ROW
BEGIN
  IF NEW.schedule_id <> OLD.schedule_id THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Booking schedule is immutable';
  END IF;

  IF OLD.status = 'cancelled' AND NEW.status = 'active' THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'A cancelled booking cannot be reopened';
  END IF;
END$$

-- Seat assignment validation ------------------------------------------
CREATE TRIGGER trg_passengers_before_insert
BEFORE INSERT ON passengers
FOR EACH ROW
BEGIN
  DECLARE v_booking_schedule INT UNSIGNED;
  DECLARE v_schedule_status VARCHAR(20);
  DECLARE v_total_seats SMALLINT UNSIGNED;
  DECLARE v_row INT;
  DECLARE v_col CHAR(1);
  DECLARE v_seat_no INT;

  IF NEW.seat_number IS NOT NULL THEN
    SELECT bk.schedule_id, s.status, b.total_seats
      INTO v_booking_schedule, v_schedule_status, v_total_seats
    FROM bookings bk
    JOIN schedules s ON s.schedule_id = bk.schedule_id
    JOIN buses b ON b.bus_id = s.bus_id
    WHERE bk.booking_id = NEW.booking_id;

    IF v_booking_schedule IS NULL THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Passenger rejected: booking does not exist';
    END IF;

    IF NEW.schedule_id <> v_booking_schedule THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Passenger schedule must match the booking schedule';
    END IF;

    IF v_schedule_status <> 'Scheduled' THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Seat assignment rejected: schedule is not open';
    END IF;

    IF NEW.seat_number NOT REGEXP '^[0-9]{1,2}[A-D]$' THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Seat number must look like 1A, 2B, ... 15D';
    END IF;

    SET v_row = CAST(REGEXP_SUBSTR(NEW.seat_number, '^[0-9]+') AS UNSIGNED);
    SET v_col = RIGHT(NEW.seat_number, 1);
    SET v_seat_no = (v_row - 1) * 4 + FIELD(v_col, 'A', 'B', 'C', 'D');

    IF v_row < 1 OR v_seat_no > v_total_seats THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Seat number is outside this bus capacity';
    END IF;
  END IF;
END$$

CREATE TRIGGER trg_passengers_before_update
BEFORE UPDATE ON passengers
FOR EACH ROW
BEGIN
  DECLARE v_booking_schedule INT UNSIGNED;
  DECLARE v_schedule_status VARCHAR(20);
  DECLARE v_total_seats SMALLINT UNSIGNED;
  DECLARE v_row INT;
  DECLARE v_col CHAR(1);
  DECLARE v_seat_no INT;

  IF NEW.booking_id <> OLD.booking_id OR NEW.schedule_id <> OLD.schedule_id THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Passenger booking and schedule are immutable';
  END IF;

  IF NEW.seat_number IS NOT NULL THEN
    SELECT bk.schedule_id, s.status, b.total_seats
      INTO v_booking_schedule, v_schedule_status, v_total_seats
    FROM bookings bk
    JOIN schedules s ON s.schedule_id = bk.schedule_id
    JOIN buses b ON b.bus_id = s.bus_id
    WHERE bk.booking_id = NEW.booking_id;

    IF NEW.schedule_id <> v_booking_schedule THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Passenger schedule must match the booking schedule';
    END IF;

    IF v_schedule_status <> 'Scheduled' THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Seat assignment rejected: schedule is not open';
    END IF;

    IF NEW.seat_number NOT REGEXP '^[0-9]{1,2}[A-D]$' THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Seat number must look like 1A, 2B, ... 15D';
    END IF;

    SET v_row = CAST(REGEXP_SUBSTR(NEW.seat_number, '^[0-9]+') AS UNSIGNED);
    SET v_col = RIGHT(NEW.seat_number, 1);
    SET v_seat_no = (v_row - 1) * 4 + FIELD(v_col, 'A', 'B', 'C', 'D');

    IF v_row < 1 OR v_seat_no > v_total_seats THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Seat number is outside this bus capacity';
    END IF;
  END IF;
END$$

-- Payment references must be present and well formed ------------------
CREATE TRIGGER trg_payments_before_insert
BEFORE INSERT ON payments
FOR EACH ROW
BEGIN
  IF NEW.transaction_ref IS NULL
     OR NEW.transaction_ref NOT REGEXP '^[A-Za-z0-9-]{6,40}$' THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'A valid gateway transaction reference is required';
  END IF;

  IF NEW.amount <= 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Payment amount must be positive';
  END IF;
END$$

-- Refunds only exist for cancelled bookings and cannot exceed the fare --
CREATE TRIGGER trg_refunds_before_insert
BEFORE INSERT ON refunds
FOR EACH ROW
BEGIN
  DECLARE v_booking_status VARCHAR(20);
  DECLARE v_booking_fare DECIMAL(10,2);

  SELECT status, total_fare INTO v_booking_status, v_booking_fare
  FROM bookings
  WHERE booking_id = NEW.booking_id;

  IF v_booking_status IS NULL THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Refund rejected: booking does not exist';
  END IF;

  IF v_booking_status <> 'cancelled' THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Refund rejected: booking is not cancelled';
  END IF;

  IF NEW.original_fare <> v_booking_fare THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Refund original fare must equal the booking fare';
  END IF;

  IF NEW.refund_amount > NEW.original_fare THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Refund cannot exceed the original fare';
  END IF;
END$$

-- Waiting list is only for sold-out trips ------------------------------
CREATE TRIGGER trg_waiting_before_insert
BEFORE INSERT ON waiting_list
FOR EACH ROW
BEGIN
  DECLARE v_total_seats SMALLINT UNSIGNED;
  DECLARE v_booked_seats INT;
  DECLARE v_booking_status VARCHAR(20);

  SELECT status INTO v_booking_status
  FROM bookings
  WHERE booking_id = NEW.booking_id;

  IF v_booking_status IS NULL OR v_booking_status <> 'active' THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Waiting entry requires an active booking';
  END IF;

  SELECT b.total_seats INTO v_total_seats
  FROM schedules s
  JOIN buses b ON b.bus_id = s.bus_id
  WHERE s.schedule_id = NEW.schedule_id;

  SELECT COUNT(*) INTO v_booked_seats
  FROM passengers p
  JOIN bookings bk ON bk.booking_id = p.booking_id
  WHERE p.schedule_id = NEW.schedule_id
    AND bk.status = 'active'
    AND p.seat_number IS NOT NULL;

  IF v_booked_seats < v_total_seats THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Waiting list is only available when the trip is sold out';
  END IF;
END$$

CREATE TRIGGER trg_waiting_before_update
BEFORE UPDATE ON waiting_list
FOR EACH ROW
BEGIN
  IF NEW.status = 'confirmed' THEN
    IF NEW.assigned_seats IS NULL
       OR JSON_LENGTH(NEW.assigned_seats) < NEW.requested_seats THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Confirmed waiting entry needs enough assigned seats';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM JSON_TABLE(
        NEW.assigned_seats,
        '$[*]' COLUMNS (
          seat VARCHAR(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci PATH '$'
        )
      ) AS jt
      JOIN passengers p
        ON p.schedule_id = NEW.schedule_id
       AND p.seat_number = jt.seat
      JOIN bookings bk
        ON bk.booking_id = p.booking_id
       AND bk.status = 'active'
    ) THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Assigned seat is already occupied';
    END IF;
  END IF;
END$$

-- =====================================================================
-- Derived-value triggers: keep bookings.passenger_count in sync.
-- The count is a stored derived attribute of the booking/passenger
-- relationship, so it can be read without a repeated COUNT(*).
-- =====================================================================
CREATE TRIGGER trg_passengers_after_insert
AFTER INSERT ON passengers
FOR EACH ROW
BEGIN
  UPDATE bookings
  SET passenger_count = passenger_count + 1
  WHERE booking_id = NEW.booking_id;
END$$

CREATE TRIGGER trg_passengers_after_update
AFTER UPDATE ON passengers
FOR EACH ROW
BEGIN
  -- Seat changes do not affect the count; only a (normally forbidden)
  -- change of parent booking would.
  IF NEW.booking_id <> OLD.booking_id THEN
    UPDATE bookings
    SET passenger_count = GREATEST(passenger_count - 1, 0)
    WHERE booking_id = OLD.booking_id;

    UPDATE bookings
    SET passenger_count = passenger_count + 1
    WHERE booking_id = NEW.booking_id;
  END IF;
END$$

CREATE TRIGGER trg_passengers_after_delete
AFTER DELETE ON passengers
FOR EACH ROW
BEGIN
  UPDATE bookings
  SET passenger_count = GREATEST(passenger_count - 1, 0)
  WHERE booking_id = OLD.booking_id;
END$$

-- =====================================================================
-- Audit triggers: record who changed a commercial row and the full
-- before/after image in audit_log. The bookings UPDATE trigger ignores
-- pure passenger_count updates so the audit trail stays focused on
-- business events rather than trigger bookkeeping.
-- =====================================================================
CREATE TRIGGER trg_bookings_after_insert
AFTER INSERT ON bookings
FOR EACH ROW
BEGIN
  INSERT INTO audit_log
    (table_name, `action`, record_id, changed_by, old_values, new_values, note)
  VALUES (
    'bookings', 'INSERT', CAST(NEW.booking_id AS CHAR), CURRENT_USER(),
    NULL,
    JSON_OBJECT(
      'pnr', NEW.pnr,
      'user_id', NEW.user_id,
      'schedule_id', NEW.schedule_id,
      'total_fare', NEW.total_fare,
      'booking_date', NEW.booking_date,
      'status', NEW.status,
      'seat_numbers', NEW.seat_numbers,
      'passenger_count', NEW.passenger_count
    ),
    'booking created'
  );
END$$

CREATE TRIGGER trg_bookings_after_update
AFTER UPDATE ON bookings
FOR EACH ROW
BEGIN
  IF NOT (NEW.status <=> OLD.status)
     OR NOT (NEW.total_fare <=> OLD.total_fare)
     OR NOT (NEW.seat_numbers <=> OLD.seat_numbers) THEN
    INSERT INTO audit_log
      (table_name, `action`, record_id, changed_by, old_values, new_values, note)
    VALUES (
      'bookings', 'UPDATE', CAST(NEW.booking_id AS CHAR), CURRENT_USER(),
      JSON_OBJECT(
        'pnr', OLD.pnr,
        'user_id', OLD.user_id,
        'schedule_id', OLD.schedule_id,
        'total_fare', OLD.total_fare,
        'booking_date', OLD.booking_date,
        'status', OLD.status,
        'seat_numbers', OLD.seat_numbers,
        'passenger_count', OLD.passenger_count
      ),
      JSON_OBJECT(
        'pnr', NEW.pnr,
        'user_id', NEW.user_id,
        'schedule_id', NEW.schedule_id,
        'total_fare', NEW.total_fare,
        'booking_date', NEW.booking_date,
        'status', NEW.status,
        'seat_numbers', NEW.seat_numbers,
        'passenger_count', NEW.passenger_count
      ),
      'booking changed'
    );
  END IF;
END$$

CREATE TRIGGER trg_bookings_after_delete
AFTER DELETE ON bookings
FOR EACH ROW
BEGIN
  INSERT INTO audit_log
    (table_name, `action`, record_id, changed_by, old_values, new_values, note)
  VALUES (
    'bookings', 'DELETE', CAST(OLD.booking_id AS CHAR), CURRENT_USER(),
    JSON_OBJECT(
      'pnr', OLD.pnr,
      'user_id', OLD.user_id,
      'schedule_id', OLD.schedule_id,
      'total_fare', OLD.total_fare,
      'booking_date', OLD.booking_date,
      'status', OLD.status,
      'seat_numbers', OLD.seat_numbers,
      'passenger_count', OLD.passenger_count
    ),
    NULL,
    'booking deleted'
  );
END$$

CREATE TRIGGER trg_payments_after_insert
AFTER INSERT ON payments
FOR EACH ROW
BEGIN
  INSERT INTO audit_log
    (table_name, `action`, record_id, changed_by, old_values, new_values, note)
  VALUES (
    'payments', 'INSERT', CAST(NEW.payment_id AS CHAR), CURRENT_USER(),
    NULL,
    JSON_OBJECT(
      'booking_id', NEW.booking_id,
      'amount', NEW.amount,
      'method', NEW.method,
      'transaction_ref', NEW.transaction_ref,
      'status', NEW.status,
      'paid_at', NEW.paid_at
    ),
    'payment recorded'
  );
END$$

CREATE TRIGGER trg_payments_after_update
AFTER UPDATE ON payments
FOR EACH ROW
BEGIN
  IF NOT (NEW.status <=> OLD.status)
     OR NOT (NEW.amount <=> OLD.amount)
     OR NOT (NEW.method <=> OLD.method)
     OR NOT (NEW.transaction_ref <=> OLD.transaction_ref) THEN
    INSERT INTO audit_log
      (table_name, `action`, record_id, changed_by, old_values, new_values, note)
    VALUES (
      'payments', 'UPDATE', CAST(NEW.payment_id AS CHAR), CURRENT_USER(),
      JSON_OBJECT(
        'booking_id', OLD.booking_id,
        'amount', OLD.amount,
        'method', OLD.method,
        'transaction_ref', OLD.transaction_ref,
        'status', OLD.status,
        'paid_at', OLD.paid_at
      ),
      JSON_OBJECT(
        'booking_id', NEW.booking_id,
        'amount', NEW.amount,
        'method', NEW.method,
        'transaction_ref', NEW.transaction_ref,
        'status', NEW.status,
        'paid_at', NEW.paid_at
      ),
      'payment changed'
    );
  END IF;
END$$

CREATE TRIGGER trg_refunds_after_insert
AFTER INSERT ON refunds
FOR EACH ROW
BEGIN
  INSERT INTO audit_log
    (table_name, `action`, record_id, changed_by, old_values, new_values, note)
  VALUES (
    'refunds', 'INSERT', CAST(NEW.refund_id AS CHAR), CURRENT_USER(),
    NULL,
    JSON_OBJECT(
      'booking_id', NEW.booking_id,
      'payment_id', NEW.payment_id,
      'passenger_name', NEW.passenger_name,
      'original_fare', NEW.original_fare,
      'cancelled_at', NEW.cancelled_at,
      'hours_before_departure', NEW.hours_before_departure,
      'refund_percentage', NEW.refund_percentage,
      'refund_amount', NEW.refund_amount,
      'status', NEW.status
    ),
    'refund recorded'
  );
END$$

CREATE TRIGGER trg_waiting_after_insert
AFTER INSERT ON waiting_list
FOR EACH ROW
BEGIN
  INSERT INTO audit_log
    (table_name, `action`, record_id, changed_by, old_values, new_values, note)
  VALUES (
    'waiting_list', 'INSERT', CAST(NEW.waiting_id AS CHAR), CURRENT_USER(),
    NULL,
    JSON_OBJECT(
      'booking_id', NEW.booking_id,
      'schedule_id', NEW.schedule_id,
      'requested_seats', NEW.requested_seats,
      'position', NEW.position,
      'status', NEW.status,
      'assigned_seats', NEW.assigned_seats
    ),
    'waiting entry created'
  );
END$$

CREATE TRIGGER trg_waiting_after_update
AFTER UPDATE ON waiting_list
FOR EACH ROW
BEGIN
  -- Log status and seat-assignment changes; ignore pure queue-compaction shifts.
  IF NOT (NEW.status <=> OLD.status)
     OR NOT (NEW.assigned_seats <=> OLD.assigned_seats) THEN
    INSERT INTO audit_log
      (table_name, `action`, record_id, changed_by, old_values, new_values, note)
    VALUES (
      'waiting_list', 'UPDATE', CAST(NEW.waiting_id AS CHAR), CURRENT_USER(),
      JSON_OBJECT(
        'booking_id', OLD.booking_id,
        'schedule_id', OLD.schedule_id,
        'requested_seats', OLD.requested_seats,
        'position', OLD.position,
        'status', OLD.status,
        'assigned_seats', OLD.assigned_seats
      ),
      JSON_OBJECT(
        'booking_id', NEW.booking_id,
        'schedule_id', NEW.schedule_id,
        'requested_seats', NEW.requested_seats,
        'position', NEW.position,
        'status', NEW.status,
        'assigned_seats', NEW.assigned_seats
      ),
      'waiting entry changed'
    );
  END IF;
END$$

DELIMITER ;
