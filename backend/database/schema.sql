-- =====================================================================
-- BusGo - MySQL 8 relational schema
-- Database : busgo_db
-- Engine   : InnoDB
-- Charset  : utf8mb4 / utf8mb4_unicode_ci
-- Tables   : 9 domain tables (users, buses, routes, schedules, bookings,
--            passengers, payments, refunds, waiting_list) plus the
--            audit_log infrastructure table maintained by triggers.
-- =====================================================================

CREATE DATABASE IF NOT EXISTS busgo_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE busgo_db;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP VIEW IF EXISTS vw_schedule_availability;
DROP VIEW IF EXISTS vw_booking_summary;
DROP VIEW IF EXISTS vw_revenue_by_route;
DROP VIEW IF EXISTS vw_waiting_list_queue;
DROP VIEW IF EXISTS vw_daily_sales;

-- audit_log has no foreign keys, so it can be dropped first.
DROP TABLE IF EXISTS audit_log;
DROP TABLE IF EXISTS waiting_list;
DROP TABLE IF EXISTS refunds;
DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS passengers;
DROP TABLE IF EXISTS bookings;
DROP TABLE IF EXISTS schedules;
DROP TABLE IF EXISTS buses;
DROP TABLE IF EXISTS routes;
DROP TABLE IF EXISTS users;

SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------
-- 1. users
-- ---------------------------------------------------------------------
CREATE TABLE users (
  user_id       INT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name     VARCHAR(120) NOT NULL,
  email         VARCHAR(150) NOT NULL,
  phone         VARCHAR(25)  NOT NULL,
  city          VARCHAR(80)  NOT NULL DEFAULT 'Kolkata',
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
                ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  UNIQUE KEY uq_users_email (email),
  CONSTRAINT chk_users_name CHECK (CHAR_LENGTH(TRIM(full_name)) >= 2),
  CONSTRAINT chk_users_email CHECK (email LIKE '%@%.%')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 2. buses
-- ---------------------------------------------------------------------
CREATE TABLE buses (
  bus_id        INT UNSIGNED NOT NULL AUTO_INCREMENT,
  bus_number    VARCHAR(20) NOT NULL,
  bus_name      VARCHAR(100) NOT NULL,
  operator      VARCHAR(120) NOT NULL,
  bus_type      ENUM('AC Sleeper', 'AC Seater', 'Non-AC Sleeper', 'Non-AC Seater')
                NOT NULL,
  is_ac         TINYINT(1) NOT NULL DEFAULT 0,
  seat_category ENUM('Sleeper', 'Seater') NOT NULL,
  total_seats   SMALLINT UNSIGNED NOT NULL,
  rating        DECIMAL(2,1) NOT NULL DEFAULT 4.5,
  amenities     JSON NOT NULL,
  image_url     VARCHAR(255) NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
                ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (bus_id),
  UNIQUE KEY uq_buses_number (bus_number),
  CONSTRAINT chk_buses_seats  CHECK (total_seats BETWEEN 1 AND 60),
  CONSTRAINT chk_buses_rating CHECK (rating BETWEEN 0.0 AND 5.0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 3. routes
-- ---------------------------------------------------------------------
CREATE TABLE routes (
  route_id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  source             VARCHAR(80) NOT NULL,
  destination        VARCHAR(80) NOT NULL,
  stops              JSON NOT NULL,
  distance_km        DECIMAL(8,2) NOT NULL DEFAULT 0,
  estimated_duration VARCHAR(30) NOT NULL DEFAULT '0h 00m',
  created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
                     ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (route_id),
  UNIQUE KEY uq_routes_corridor (source, destination),
  CONSTRAINT chk_routes_distance CHECK (distance_km >= 0),
  CONSTRAINT chk_routes_cities CHECK (source <> destination)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 4. schedules
--    Fare belongs to the dated trip, not to the route.
-- ---------------------------------------------------------------------
CREATE TABLE schedules (
  schedule_id    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  bus_id         INT UNSIGNED NOT NULL,
  route_id       INT UNSIGNED NOT NULL,
  journey_date   DATE NOT NULL,
  departure_time TIME NOT NULL,
  arrival_time   TIME NOT NULL,
  fare           DECIMAL(10,2) NOT NULL,
  status         ENUM('Scheduled', 'Departed', 'Cancelled') NOT NULL
                 DEFAULT 'Scheduled',
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
                 ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (schedule_id),
  UNIQUE KEY uq_schedules_bus_slot (bus_id, journey_date, departure_time),
  KEY idx_schedules_route_date (route_id, journey_date),
  KEY idx_schedules_date_status (journey_date, status),
  CONSTRAINT fk_schedules_bus
    FOREIGN KEY (bus_id) REFERENCES buses (bus_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_schedules_route
    FOREIGN KEY (route_id) REFERENCES routes (route_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_schedules_fare CHECK (fare >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 5. bookings
--    seat_numbers keeps the commercial snapshot so a cancelled ticket can
--    still be displayed after its active seat assignments are released.
-- ---------------------------------------------------------------------
CREATE TABLE bookings (
  booking_id   INT UNSIGNED NOT NULL AUTO_INCREMENT,
  pnr          VARCHAR(24) NOT NULL,
  user_id      INT UNSIGNED NOT NULL,
  schedule_id  INT UNSIGNED NOT NULL,
  total_fare   DECIMAL(10,2) NOT NULL,
  booking_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status       ENUM('active', 'cancelled') NOT NULL DEFAULT 'active',
  seat_numbers JSON NOT NULL,
  -- Derived attribute maintained by the passenger AFTER INSERT/DELETE
  -- triggers in triggers.sql. It is intentionally stored (not computed)
  -- so booking summaries avoid a COUNT(*) over the passenger table.
  passenger_count SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
               ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (booking_id),
  UNIQUE KEY uq_bookings_pnr (pnr),
  KEY idx_bookings_user (user_id, booking_date),
  KEY idx_bookings_schedule_status (schedule_id, status),
  CONSTRAINT fk_bookings_user
    FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_bookings_schedule
    FOREIGN KEY (schedule_id) REFERENCES schedules (schedule_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_bookings_fare CHECK (total_fare >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 6. passengers
--    schedule_id is intentionally denormalised (per blueprint) so seat
--    availability is a single-table lookup with a real UNIQUE guarantee.
--    seat_number is NULL for waiting-list and cancelled/released seats;
--    MySQL UNIQUE allows multiple NULL values.
-- ---------------------------------------------------------------------
CREATE TABLE passengers (
  passenger_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  booking_id   INT UNSIGNED NOT NULL,
  schedule_id  INT UNSIGNED NOT NULL,
  full_name    VARCHAR(120) NOT NULL,
  age          TINYINT UNSIGNED NOT NULL,
  gender       ENUM('Male', 'Female', 'Other') NOT NULL,
  email        VARCHAR(150) NOT NULL,
  phone        VARCHAR(25) NOT NULL,
  seat_number  VARCHAR(10) NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (passenger_id),
  UNIQUE KEY uq_passengers_schedule_seat (schedule_id, seat_number),
  KEY idx_passengers_booking (booking_id),
  KEY idx_passengers_schedule (schedule_id),
  CONSTRAINT fk_passengers_booking
    FOREIGN KEY (booking_id) REFERENCES bookings (booking_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_passengers_schedule
    FOREIGN KEY (schedule_id) REFERENCES schedules (schedule_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT chk_passengers_age CHECK (age BETWEEN 1 AND 120)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 7. payments (one booking can have many payment rows: retry/refund trail)
-- ---------------------------------------------------------------------
CREATE TABLE payments (
  payment_id      INT UNSIGNED NOT NULL AUTO_INCREMENT,
  booking_id      INT UNSIGNED NOT NULL,
  amount          DECIMAL(10,2) NOT NULL,
  method          ENUM('UPI', 'Debit Card', 'Credit Card', 'Net Banking') NOT NULL,
  transaction_ref VARCHAR(40) NOT NULL,
  status          ENUM('success', 'refunded', 'pending') NOT NULL DEFAULT 'pending',
  paid_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (payment_id),
  UNIQUE KEY uq_payments_ref (transaction_ref),
  KEY idx_payments_booking (booking_id),
  KEY idx_payments_status_paid (status, paid_at),
  CONSTRAINT fk_payments_booking
    FOREIGN KEY (booking_id) REFERENCES bookings (booking_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT chk_payments_amount CHECK (amount > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 8. refunds
-- ---------------------------------------------------------------------
CREATE TABLE refunds (
  refund_id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  booking_id             INT UNSIGNED NOT NULL,
  payment_id             INT UNSIGNED NULL,
  passenger_name         VARCHAR(120) NOT NULL,
  original_fare          DECIMAL(10,2) NOT NULL,
  cancelled_at           DATETIME NOT NULL,
  hours_before_departure DECIMAL(8,1) NOT NULL DEFAULT 0,
  refund_percentage      DECIMAL(5,2) NOT NULL DEFAULT 0,
  refund_amount          DECIMAL(10,2) NOT NULL DEFAULT 0,
  status                 ENUM('processed', 'pending') NOT NULL DEFAULT 'pending',
  created_at             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (refund_id),
  KEY idx_refunds_booking (booking_id),
  KEY idx_refunds_payment (payment_id),
  CONSTRAINT fk_refunds_booking
    FOREIGN KEY (booking_id) REFERENCES bookings (booking_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_refunds_payment
    FOREIGN KEY (payment_id) REFERENCES payments (payment_id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT chk_refunds_original CHECK (original_fare >= 0),
  CONSTRAINT chk_refunds_hours CHECK (hours_before_departure >= 0),
  CONSTRAINT chk_refunds_pct CHECK (refund_percentage BETWEEN 0 AND 100),
  CONSTRAINT chk_refunds_amount CHECK (refund_amount >= 0),
  CONSTRAINT chk_refunds_cap CHECK (refund_amount <= original_fare)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 9. waiting_list
-- ---------------------------------------------------------------------
CREATE TABLE waiting_list (
  waiting_id      INT UNSIGNED NOT NULL AUTO_INCREMENT,
  booking_id      INT UNSIGNED NOT NULL,
  schedule_id     INT UNSIGNED NOT NULL,
  passenger_name  VARCHAR(120) NOT NULL,
  passenger_phone VARCHAR(25) NOT NULL,
  passenger_email VARCHAR(150) NOT NULL,
  requested_seats SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  position        INT UNSIGNED NOT NULL,
  status          ENUM('waiting', 'confirmed', 'cancelled') NOT NULL DEFAULT 'waiting',
  assigned_seats  JSON NULL,
  joined_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
                  ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (waiting_id),
  KEY idx_waiting_schedule_queue (schedule_id, status, position),
  KEY idx_waiting_booking (booking_id),
  CONSTRAINT fk_waiting_booking
    FOREIGN KEY (booking_id) REFERENCES bookings (booking_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_waiting_schedule
    FOREIGN KEY (schedule_id) REFERENCES schedules (schedule_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT chk_waiting_seats CHECK (requested_seats BETWEEN 1 AND 6),
  CONSTRAINT chk_waiting_position CHECK (position >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 10. audit_log (infrastructure, not part of the 9-table domain model)
--     Written by AFTER INSERT/UPDATE/DELETE triggers on bookings,
--     payments and refunds. JSON columns keep the complete row image so
--     an administrator can reconstruct what changed and by which MySQL
--     account without widening the domain tables.
-- ---------------------------------------------------------------------
CREATE TABLE audit_log (
  audit_id    BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  table_name  VARCHAR(64) NOT NULL,
  `action`    VARCHAR(10) NOT NULL,
  record_id   VARCHAR(64) NULL,
  changed_by  VARCHAR(100) NOT NULL,
  changed_at  DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  old_values  JSON NULL,
  new_values  JSON NULL,
  note        VARCHAR(255) NULL,
  PRIMARY KEY (audit_id),
  KEY idx_audit_table_time (table_name, changed_at),
  KEY idx_audit_record (table_name, record_id),
  CONSTRAINT chk_audit_action CHECK (`action` IN ('INSERT', 'UPDATE', 'DELETE'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
