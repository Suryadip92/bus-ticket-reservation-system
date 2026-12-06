-- =====================================================================
-- BusGo - additive assignment upgrade migration (SAFE / IDEMPOTENT)
-- ---------------------------------------------------------------------
-- This file contains ONLY additive, re-runnable changes. It never drops a
-- domain table, never truncates data and never rewrites existing rows
-- except to backfill the new derived column.
--
-- What it adds
--   1. audit_log infrastructure table + indexes (if missing)
--   2. bookings.passenger_count derived column (if missing)
--   3. Extra demo rows: buses 11-15, routes 11-15, schedules 25-36,
--      bookings 23-57, their passengers/payments and 4 refunds
--   4. A final backfill of bookings.passenger_count
--
-- Run order for an existing database:
--   mysql -u <admin> -p busgo_db < migration_assignment_upgrade.sql
--   mysql -u <admin> -p busgo_db < triggers.sql
--
-- Fresh installs should keep using schema.sql + triggers.sql + seed.sql;
-- this migration is only for databases created before the assignment
-- upgrade. Take a mysqldump backup first.
-- =====================================================================

USE busgo_db;

CREATE TABLE IF NOT EXISTS audit_log (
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

DROP PROCEDURE IF EXISTS sp_migration_add_passenger_count;
DELIMITER $$
CREATE PROCEDURE sp_migration_add_passenger_count()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'bookings'
      AND column_name = 'passenger_count'
  ) THEN
    ALTER TABLE bookings
      ADD COLUMN passenger_count SMALLINT UNSIGNED NOT NULL DEFAULT 0
      AFTER seat_numbers;
  END IF;
END$$
DELIMITER ;

CALL sp_migration_add_passenger_count();
DROP PROCEDURE sp_migration_add_passenger_count;

-- ---------------------------------------------------------------------
-- Additive demo data (INSERT IGNORE keeps this re-runnable)
-- ---------------------------------------------------------------------
INSERT IGNORE INTO buses (bus_id, bus_number, bus_name, operator, bus_type, is_ac, seat_category, total_seats, rating, amenities, image_url) VALUES
(11, 'WB-30-BG-7788', 'Sunrise Voyager', 'Sunrise Travels', 'AC Seater', 1, 'Seater', 40, 4.60, JSON_ARRAY('WiFi', 'Charging Point', 'Water Bottle', 'Reading Light'), '/src/assets/images/coach_green_line_1795413461347.jpg'),
(12, 'OD-05-BG-3344', 'Coastal Express', 'Coastal Mobility', 'Non-AC Seater', 0, 'Seater', 36, 4.30, JSON_ARRAY('Charging Point', 'Luggage Rack', 'Emergency Exit'), '/src/assets/images/coach_city_travels_1795413462102.jpg'),
(13, 'BR-08-BG-9911', 'Ganga Express', 'Ganga Roadlines', 'AC Sleeper', 1, 'Sleeper', 32, 4.70, JSON_ARRAY('WiFi', 'Charging Point', 'Blanket', 'Water Bottle', 'CCTV'), '/src/assets/images/coach_royal_express_1795413461697.jpg'),
(14, 'JH-04-BG-5522', 'Chhota Nagpur Express', 'Plateau Travels', 'Non-AC Sleeper', 0, 'Sleeper', 36, 4.20, JSON_ARRAY('Charging Point', 'Blanket', 'GPS Tracking'), '/src/assets/images/coach_green_line_1795413461347.jpg'),
(15, 'WB-40-BG-6633', 'Heritage Coach', 'Heritage Fleet', 'AC Seater', 1, 'Seater', 32, 4.50, JSON_ARRAY('WiFi', 'Charging Point', 'Water Bottle', 'Reading Light'), '/src/assets/images/coach_green_line_1795413461347.jpg');

INSERT IGNORE INTO routes (route_id, source, destination, stops, distance_km, estimated_duration) VALUES
(11, 'Howrah', 'Durgapur', JSON_ARRAY('Howrah', 'Dankuni', 'Bardhaman', 'Panagarh', 'Durgapur'), 160.00, '2h 50m'),
(12, 'Kolkata', 'Bhubaneswar', JSON_ARRAY('Kolkata', 'Kharagpur', 'Balasore', 'Cuttack', 'Bhubaneswar'), 450.00, '8h 40m'),
(13, 'Siliguri', 'Kolkata', JSON_ARRAY('Siliguri', 'Raiganj', 'Malda', 'Baharampur', 'Krishnanagar', 'Kolkata'), 560.00, '11h 30m'),
(14, 'Ranchi', 'Patna', JSON_ARRAY('Ranchi', 'Bundu', 'Daltonganj', 'Aurangabad', 'Patna'), 330.00, '6h 30m'),
(15, 'Durgapur', 'Kolkata', JSON_ARRAY('Durgapur', 'Panagarh', 'Bardhaman', 'Dankuni', 'Kolkata'), 170.00, '3h 00m');

INSERT IGNORE INTO schedules (schedule_id, bus_id, route_id, journey_date, departure_time, arrival_time, fare, status) VALUES
(25, 11, 11, '2026-12-25', '06:30:00', '09:20:00', 380.00, 'Scheduled'),
(26, 12, 12, '2026-12-25', '20:00:00', '04:40:00', 720.00, 'Scheduled'),
(27, 13, 13, '2026-12-26', '19:30:00', '07:00:00', 1100.00, 'Scheduled'),
(28, 14, 14, '2026-12-27', '07:00:00', '13:30:00', 520.00, 'Scheduled'),
(29, 15, 15, '2026-12-25', '15:00:00', '18:00:00', 360.00, 'Scheduled'),
(30, 11, 1, '2026-12-27', '09:30:00', '12:30:00', 470.00, 'Scheduled'),
(31, 12, 4, '2026-12-28', '21:00:00', '05:30:00', 900.00, 'Scheduled'),
(32, 13, 5, '2026-12-29', '18:00:00', '06:00:00', 1150.00, 'Scheduled'),
(33, 14, 8, '2026-12-26', '06:00:00', '11:30:00', 500.00, 'Scheduled'),
(34, 15, 7, '2026-12-28', '07:30:00', '09:30:00', 280.00, 'Scheduled'),
(35, 11, 10, '2026-12-29', '20:30:00', '05:15:00', 910.00, 'Scheduled'),
(36, 12, 2, '2026-12-30', '07:00:00', '11:00:00', 500.00, 'Scheduled');

INSERT IGNORE INTO bookings (booking_id, pnr, user_id, schedule_id, total_fare, booking_date, status, seat_numbers) VALUES
(23, 'BG202612250023', 2, 25, 760.00, '2026-11-23 09:10:00', 'active', JSON_ARRAY('1A', '1B')),
(24, 'BG202612250024', 3, 25, 380.00, '2026-11-23 10:05:00', 'active', JSON_ARRAY('1C')),
(25, 'BG202612250025', 4, 25, 760.00, '2026-11-23 11:30:00', 'active', JSON_ARRAY('1D', '2A')),
(26, 'BG202612250026', 5, 25, 380.00, '2026-11-23 12:15:00', 'cancelled', JSON_ARRAY('2B')),
(27, 'BG202612250027', 6, 25, 1140.00, '2026-11-23 15:00:00', 'active', JSON_ARRAY('2C', '2D', '3A')),
(28, 'BG202612250028', 7, 26, 1440.00, '2026-11-24 08:20:00', 'active', JSON_ARRAY('1A', '1B')),
(29, 'BG202612250029', 8, 26, 720.00, '2026-11-24 09:25:00', 'active', JSON_ARRAY('1C')),
(30, 'BG202612250030', 9, 26, 1440.00, '2026-11-24 10:40:00', 'active', JSON_ARRAY('1D', '2A')),
(31, 'BG202612250031', 10, 26, 720.00, '2026-11-24 12:10:00', 'cancelled', JSON_ARRAY('2B')),
(32, 'BG202612260032', 11, 27, 1100.00, '2026-11-25 09:00:00', 'active', JSON_ARRAY('1A')),
(33, 'BG202612260033', 12, 27, 2200.00, '2026-11-25 10:30:00', 'active', JSON_ARRAY('1B', '1C')),
(34, 'BG202612260034', 13, 27, 1100.00, '2026-11-25 11:45:00', 'active', JSON_ARRAY('1D')),
(35, 'BG202612270035', 14, 28, 1040.00, '2026-11-25 14:20:00', 'active', JSON_ARRAY('1A', '1B')),
(36, 'BG202612270036', 15, 28, 520.00, '2026-11-25 16:10:00', 'active', JSON_ARRAY('1C')),
(37, 'BG202612270037', 16, 28, 1040.00, '2026-11-25 17:30:00', 'cancelled', JSON_ARRAY('1D', '2A')),
(38, 'BG202612250038', 17, 29, 360.00, '2026-11-26 08:00:00', 'active', JSON_ARRAY('1A')),
(39, 'BG202612250039', 18, 29, 720.00, '2026-11-26 09:15:00', 'active', JSON_ARRAY('1B', '1C')),
(40, 'BG202612250040', 19, 29, 360.00, '2026-11-26 10:45:00', 'active', JSON_ARRAY('1D')),
(41, 'BG202612270041', 20, 30, 940.00, '2026-11-26 12:20:00', 'active', JSON_ARRAY('1A', '1B')),
(42, 'BG202612270042', 1, 30, 470.00, '2026-11-26 14:00:00', 'active', JSON_ARRAY('1C')),
(43, 'BG202612280043', 2, 31, 900.00, '2026-11-27 08:30:00', 'active', JSON_ARRAY('1A')),
(44, 'BG202612280044', 3, 31, 1800.00, '2026-11-27 09:50:00', 'active', JSON_ARRAY('1B', '1C')),
(45, 'BG202612290045', 4, 32, 1150.00, '2026-11-27 11:10:00', 'active', JSON_ARRAY('1A')),
(46, 'BG202612290046', 5, 32, 2300.00, '2026-11-27 12:40:00', 'cancelled', JSON_ARRAY('1B', '1C')),
(47, 'BG202612260047', 6, 33, 500.00, '2026-11-28 08:10:00', 'active', JSON_ARRAY('1A')),
(48, 'BG202612260048', 7, 33, 1000.00, '2026-11-28 09:30:00', 'active', JSON_ARRAY('1B', '1C')),
(49, 'BG202612280049', 8, 34, 280.00, '2026-11-28 10:50:00', 'active', JSON_ARRAY('1A')),
(50, 'BG202612280050', 9, 34, 560.00, '2026-11-28 12:05:00', 'active', JSON_ARRAY('1B', '1C')),
(51, 'BG202612290051', 10, 35, 910.00, '2026-11-29 08:40:00', 'active', JSON_ARRAY('1A')),
(52, 'BG202612290052', 11, 35, 1820.00, '2026-11-29 10:00:00', 'active', JSON_ARRAY('1B', '1C')),
(53, 'BG202612300053', 12, 36, 500.00, '2026-11-29 11:20:00', 'active', JSON_ARRAY('1A')),
(54, 'BG202612300054', 13, 36, 1000.00, '2026-11-29 13:00:00', 'active', JSON_ARRAY('1B', '1C')),
(55, 'BG202612250055', 14, 1, 450.00, '2026-11-30 09:00:00', 'active', JSON_ARRAY('2A')),
(56, 'BG202612250056', 15, 9, 2500.00, '2026-11-30 10:30:00', 'active', JSON_ARRAY('3A', '3B')),
(57, 'BG202612250057', 16, 15, 780.00, '2026-11-30 12:00:00', 'active', JSON_ARRAY('6B'));

DROP TEMPORARY TABLE IF EXISTS tmp_assignment_passengers;
CREATE TEMPORARY TABLE tmp_assignment_passengers (
  booking_pnr   VARCHAR(24) NOT NULL,
  schedule_id   INT UNSIGNED NOT NULL,
  full_name     VARCHAR(120) NOT NULL,
  age           TINYINT UNSIGNED NOT NULL,
  gender        ENUM('Male', 'Female', 'Other') NOT NULL,
  email         VARCHAR(150) NOT NULL,
  phone         VARCHAR(25) NOT NULL,
  seat_number   VARCHAR(10) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO tmp_assignment_passengers (booking_pnr, schedule_id, full_name, age, gender, email, phone, seat_number) VALUES
('BG202612250023', 25, 'Ritwik Sen', 29, 'Male', 'ritwik.sen@gmail.com', '+91 98741 22019', '1A'),
('BG202612250023', 25, 'Meghna Sen', 27, 'Female', 'meghna.sen@gmail.com', '+91 98741 22020', '1B'),
('BG202612250024', 25, 'Debanjan Mukherjee', 34, 'Male', 'debanjan.m@outlook.com', '+91 94331 66712', '1C'),
('BG202612250025', 25, 'Subhajit Roy', 31, 'Male', 'subhajit.roy@gmail.com', '+91 99032 11904', '1D'),
('BG202612250025', 25, 'Moumita Roy', 28, 'Female', 'moumita.roy@gmail.com', '+91 99032 11905', '2A'),
('BG202612250026', 25, 'Arnab Bose', 41, 'Male', 'arnab.bose@yahoo.in', '+91 98311 45209', NULL),
('BG202612250027', 25, 'TechCorp Delegate 21', 30, 'Male', 'delegate21@techcorp.in', '+91 98300 10020', '2C'),
('BG202612250027', 25, 'TechCorp Delegate 22', 28, 'Female', 'delegate22@techcorp.in', '+91 98300 10021', '2D'),
('BG202612250027', 25, 'TechCorp Delegate 23', 35, 'Male', 'delegate23@techcorp.in', '+91 98300 10022', '3A'),
('BG202612250028', 26, 'Summit Guest 21', 27, 'Male', 'guest21@summit.in', '+91 97480 20020', '1A'),
('BG202612250028', 26, 'Summit Guest 22', 33, 'Female', 'guest22@summit.in', '+91 97480 20021', '1B'),
('BG202612250029', 26, 'Priya Sharma', 26, 'Female', 'priya.sharma@gmail.com', '+91 98360 77812', '1C'),
('BG202612250030', 26, 'Koushik Saha', 33, 'Male', 'koushik.saha@gmail.com', '+91 94322 89103', '1D'),
('BG202612250030', 26, 'Rina Saha', 31, 'Female', 'rina.saha@gmail.com', '+91 94322 89104', '2A'),
('BG202612250031', 26, 'Nandini Gupta', 29, 'Female', 'nandini.g@gmail.com', '+91 98302 33419', NULL),
('BG202612260032', 27, 'Biswajit Panda', 37, 'Male', 'biswajit.panda@gmail.com', '+91 94370 11298', '1A'),
('BG202612260033', 27, 'Smaranika Mohanty', 30, 'Female', 'smaranika.m@gmail.com', '+91 99371 55029', '1B'),
('BG202612260033', 27, 'Rakesh Mohanty', 34, 'Male', 'rakesh.m@gmail.com', '+91 99371 55030', '1C'),
('BG202612260034', 27, 'Vivek Kumar', 28, 'Male', 'vivek.kumar@gmail.com', '+91 93341 88721', '1D'),
('BG202612270035', 28, 'Aditya Narayan', 35, 'Male', 'aditya.n@gmail.com', '+91 94311 40219', '1A'),
('BG202612270035', 28, 'Pooja Narayan', 32, 'Female', 'pooja.n@gmail.com', '+91 94311 40220', '1B'),
('BG202612270036', 28, 'Prakash Jha', 44, 'Male', 'prakash.jha@gmail.com', '+91 98112 77341', '1C'),
('BG202612270037', 28, 'Sourav Mondal', 27, 'Male', 'sourav.m@gmail.com', '+91 97321 64092', NULL),
('BG202612270037', 28, 'Rupa Mondal', 25, 'Female', 'rupa.m@gmail.com', '+91 97321 64093', NULL),
('BG202612250038', 29, 'Tanushree Pal', 23, 'Female', 'tanushree.p@gmail.com', '+91 98309 12456', '1A'),
('BG202612250039', 29, 'Rajeshwari Singh', 32, 'Female', 'rajeshwari.s@gmail.com', '+91 98350 77889', '1B'),
('BG202612250039', 29, 'Amit Singh', 35, 'Male', 'amit.singh@gmail.com', '+91 98350 77890', '1C'),
('BG202612250040', 29, 'Indranil Roy', 38, 'Male', 'indranil.roy@gmail.com', '+91 98301 99123', '1D'),
('BG202612270041', 30, 'BusGo Administrator', 40, 'Male', 'admin@busgo.in', '+91 98300 00001', '1A'),
('BG202612270041', 30, 'Ananya Chatterjee', 21, 'Female', 'ananya.c@busgo.in', '+91 98304 51291', '1B'),
('BG202612270042', 30, 'Suryadip Das', 22, 'Male', 'suryadip.das@busgo.in', '+91 98304 51290', '1C'),
('BG202612280043', 31, 'Ritwik Sen', 29, 'Male', 'ritwik.sen@gmail.com', '+91 98741 22019', '1A'),
('BG202612280044', 31, 'Debanjan Mukherjee', 34, 'Male', 'debanjan.m@outlook.com', '+91 94331 66712', '1B'),
('BG202612280044', 31, 'Ishita Mukherjee', 30, 'Female', 'ishita.m@outlook.com', '+91 94331 66713', '1C'),
('BG202612290045', 32, 'Subhajit Roy', 31, 'Male', 'subhajit.roy@gmail.com', '+91 99032 11904', '1A'),
('BG202612290046', 32, 'Arnab Bose', 41, 'Male', 'arnab.bose@yahoo.in', '+91 98311 45209', NULL),
('BG202612290046', 32, 'Madhumita Bose', 39, 'Female', 'madhumita.bose@yahoo.in', '+91 98311 45210', NULL),
('BG202612260047', 33, 'TechCorp Delegate 24', 31, 'Male', 'delegate24@techcorp.in', '+91 98300 10023', '1A'),
('BG202612260048', 33, 'Summit Guest 23', 29, 'Female', 'guest23@summit.in', '+91 97480 20022', '1B'),
('BG202612260048', 33, 'Summit Guest 24', 36, 'Male', 'guest24@summit.in', '+91 97480 20023', '1C'),
('BG202612280049', 34, 'Priya Sharma', 26, 'Female', 'priya.sharma@gmail.com', '+91 98360 77812', '1A'),
('BG202612280050', 34, 'Koushik Saha', 33, 'Male', 'koushik.saha@gmail.com', '+91 94322 89103', '1B'),
('BG202612280050', 34, 'Rina Saha', 31, 'Female', 'rina.saha@gmail.com', '+91 94322 89104', '1C'),
('BG202612290051', 35, 'Nandini Gupta', 29, 'Female', 'nandini.g@gmail.com', '+91 98302 33419', '1A'),
('BG202612290052', 35, 'Biswajit Panda', 37, 'Male', 'biswajit.panda@gmail.com', '+91 94370 11298', '1B'),
('BG202612290052', 35, 'Smaranika Mohanty', 30, 'Female', 'smaranika.m@gmail.com', '+91 99371 55029', '1C'),
('BG202612300053', 36, 'Smaranika Mohanty', 30, 'Female', 'smaranika.m@gmail.com', '+91 99371 55029', '1A'),
('BG202612300054', 36, 'Vivek Kumar', 28, 'Male', 'vivek.kumar@gmail.com', '+91 93341 88721', '1B'),
('BG202612300054', 36, 'Neha Kumari', 26, 'Female', 'neha.k@gmail.com', '+91 93341 88722', '1C'),
('BG202612250055', 1, 'Aditya Narayan', 35, 'Male', 'aditya.n@gmail.com', '+91 94311 40219', '2A'),
('BG202612250056', 9, 'Prakash Jha', 44, 'Male', 'prakash.jha@gmail.com', '+91 98112 77341', '3A'),
('BG202612250056', 9, 'Sunita Jha', 40, 'Female', 'sunita.jha@gmail.com', '+91 98112 77342', '3B'),
('BG202612250057', 15, 'Sourav Mondal', 27, 'Male', 'sourav.m@gmail.com', '+91 97321 64092', '6B');

INSERT INTO passengers (booking_id, schedule_id, full_name, age, gender, email, phone, seat_number)
SELECT bk.booking_id, bk.schedule_id, t.full_name, t.age, t.gender, t.email, t.phone, t.seat_number
FROM tmp_assignment_passengers t
JOIN bookings bk ON bk.pnr = t.booking_pnr AND bk.schedule_id = t.schedule_id
WHERE NOT EXISTS (
  SELECT 1 FROM passengers p
  WHERE p.booking_id = bk.booking_id AND p.full_name = t.full_name AND p.email = t.email
)
AND NOT EXISTS (
  SELECT 1 FROM passengers p2
  WHERE t.seat_number IS NOT NULL AND p2.schedule_id = bk.schedule_id AND p2.seat_number = t.seat_number
);

DROP TEMPORARY TABLE tmp_assignment_passengers;

INSERT IGNORE INTO payments (payment_id, booking_id, amount, method, transaction_ref, status, paid_at) VALUES
(23, 23, 760.00, 'Debit Card', 'TXN-A10023', 'success', '2026-11-23 09:10:00'),
(24, 24, 380.00, 'UPI', 'TXN-A10024', 'success', '2026-11-23 10:05:00'),
(25, 25, 760.00, 'Credit Card', 'TXN-A10025', 'success', '2026-11-23 11:30:00'),
(26, 26, 380.00, 'Net Banking', 'TXN-A10026', 'refunded', '2026-11-23 12:15:00'),
(27, 27, 1140.00, 'Debit Card', 'TXN-A10027', 'success', '2026-11-23 15:00:00'),
(28, 28, 1440.00, 'UPI', 'TXN-A10028', 'success', '2026-11-24 08:20:00'),
(29, 29, 720.00, 'Credit Card', 'TXN-A10029', 'success', '2026-11-24 09:25:00'),
(30, 30, 1440.00, 'Net Banking', 'TXN-A10030', 'success', '2026-11-24 10:40:00'),
(31, 31, 720.00, 'Debit Card', 'TXN-A10031', 'refunded', '2026-11-24 12:10:00'),
(32, 32, 1100.00, 'UPI', 'TXN-A10032', 'success', '2026-11-25 09:00:00'),
(33, 33, 2200.00, 'Credit Card', 'TXN-A10033', 'success', '2026-11-25 10:30:00'),
(34, 34, 1100.00, 'Net Banking', 'TXN-A10034', 'success', '2026-11-25 11:45:00'),
(35, 35, 1040.00, 'Debit Card', 'TXN-A10035', 'success', '2026-11-25 14:20:00'),
(36, 36, 520.00, 'UPI', 'TXN-A10036', 'success', '2026-11-25 16:10:00'),
(37, 37, 1040.00, 'Credit Card', 'TXN-A10037', 'refunded', '2026-11-25 17:30:00'),
(38, 38, 360.00, 'Net Banking', 'TXN-A10038', 'success', '2026-11-26 08:00:00'),
(39, 39, 720.00, 'Debit Card', 'TXN-A10039', 'success', '2026-11-26 09:15:00'),
(40, 40, 360.00, 'UPI', 'TXN-A10040', 'success', '2026-11-26 10:45:00'),
(41, 41, 940.00, 'Credit Card', 'TXN-A10041', 'success', '2026-11-26 12:20:00'),
(42, 42, 470.00, 'Net Banking', 'TXN-A10042', 'success', '2026-11-26 14:00:00'),
(43, 43, 900.00, 'Debit Card', 'TXN-A10043', 'success', '2026-11-27 08:30:00'),
(44, 44, 1800.00, 'UPI', 'TXN-A10044', 'success', '2026-11-27 09:50:00'),
(45, 45, 1150.00, 'Credit Card', 'TXN-A10045', 'success', '2026-11-27 11:10:00'),
(46, 46, 2300.00, 'Net Banking', 'TXN-A10046', 'refunded', '2026-11-27 12:40:00'),
(47, 47, 500.00, 'Debit Card', 'TXN-A10047', 'success', '2026-11-28 08:10:00'),
(48, 48, 1000.00, 'UPI', 'TXN-A10048', 'success', '2026-11-28 09:30:00'),
(49, 49, 280.00, 'Credit Card', 'TXN-A10049', 'success', '2026-11-28 10:50:00'),
(50, 50, 560.00, 'Net Banking', 'TXN-A10050', 'success', '2026-11-28 12:05:00'),
(51, 51, 910.00, 'Debit Card', 'TXN-A10051', 'success', '2026-11-29 08:40:00'),
(52, 52, 1820.00, 'UPI', 'TXN-A10052', 'success', '2026-11-29 10:00:00'),
(53, 53, 500.00, 'Credit Card', 'TXN-A10053', 'success', '2026-11-29 11:20:00'),
(54, 54, 1000.00, 'Net Banking', 'TXN-A10054', 'success', '2026-11-29 13:00:00'),
(55, 55, 450.00, 'Debit Card', 'TXN-A10055', 'success', '2026-11-30 09:00:00'),
(56, 56, 2500.00, 'UPI', 'TXN-A10056', 'success', '2026-11-30 10:30:00'),
(57, 57, 780.00, 'Credit Card', 'TXN-A10057', 'success', '2026-11-30 12:00:00');

INSERT IGNORE INTO refunds (refund_id, booking_id, payment_id, passenger_name, original_fare, cancelled_at, hours_before_departure, refund_percentage, refund_amount, status) VALUES
(4, 26, 26, 'Arnab Bose', 380.00, '2026-12-20 10:00:00', 116.50, 90.00, 342.00, 'processed'),
(5, 31, 31, 'Nandini Gupta', 720.00, '2026-12-22 09:00:00', 83.00, 90.00, 648.00, 'processed'),
(6, 37, 37, 'Sourav Mondal', 1040.00, '2026-12-24 18:00:00', 61.00, 90.00, 936.00, 'processed'),
(7, 46, 46, 'Arnab Bose', 2300.00, '2026-12-28 10:00:00', 32.00, 90.00, 2070.00, 'processed');

-- ---------------------------------------------------------------------
-- Derived-column backfill (correct whether or not the passenger triggers
-- were present when the rows above were inserted)
-- ---------------------------------------------------------------------
UPDATE bookings bk
SET passenger_count = (
  SELECT COUNT(*) FROM passengers p WHERE p.booking_id = bk.booking_id
)
WHERE passenger_count <> (
  SELECT COUNT(*) FROM passengers p WHERE p.booking_id = bk.booking_id
);
