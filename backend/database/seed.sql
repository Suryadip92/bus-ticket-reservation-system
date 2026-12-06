-- =====================================================================
-- BusGo - realistic Indian demo dataset
-- Accounts (all demo accounts share the password: Passw0rd!)
--   suryadip.das@busgo.in  -> USR-01 (customer)
--   priya.sharma@gmail.com -> USR-08 (waiting-list customer)
--   admin@busgo.in         -> USR-20 (administrator)
--
-- Volume after a fresh run: 20 users, 15 buses, 15 routes, 36 schedules,
-- 57 bookings, 110 passengers, 57 payments, 7 refunds, 2 waiting rows.
-- The original IDs 1-24 and the sold-out SCH-04 scenario are preserved;
-- the assignment expansion block at the end of the file adds IDs 25+.
-- =====================================================================

USE busgo_db;

SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE audit_log;
TRUNCATE TABLE waiting_list;
TRUNCATE TABLE refunds;
TRUNCATE TABLE payments;
TRUNCATE TABLE passengers;
TRUNCATE TABLE bookings;
TRUNCATE TABLE schedules;
TRUNCATE TABLE buses;
TRUNCATE TABLE routes;
TRUNCATE TABLE users;
SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------
-- Users (20) - bcrypt hash of Passw0rd!
-- ---------------------------------------------------------------------
INSERT INTO users (user_id, full_name, email, phone, city, password_hash, role) VALUES
(1,  'Suryadip Das',        'suryadip.das@busgo.in',       '+91 98304 51290', 'Kolkata',     '$2b$10$jEAR7K9E0OTORLgSsnIewO1YfTgtSv8LTOO/XBfMfC1T0497nVmDe', 'admin'),
(2,  'Ritwik Sen',          'ritwik.sen@gmail.com',        '+91 98741 22019', 'Kolkata',     '$2b$10$jEAR7K9E0OTORLgSsnIewO1YfTgtSv8LTOO/XBfMfC1T0497nVmDe', 'user'),
(3,  'Debanjan Mukherjee',  'debanjan.m@outlook.com',      '+91 94331 66712', 'Durgapur',    '$2b$10$jEAR7K9E0OTORLgSsnIewO1YfTgtSv8LTOO/XBfMfC1T0497nVmDe', 'user'),
(4,  'Subhajit Roy',        'subhajit.roy@gmail.com',      '+91 99032 11904', 'Kolkata',     '$2b$10$jEAR7K9E0OTORLgSsnIewO1YfTgtSv8LTOO/XBfMfC1T0497nVmDe', 'user'),
(5,  'Arnab Bose',          'arnab.bose@yahoo.in',         '+91 98311 45209', 'Asansol',     '$2b$10$jEAR7K9E0OTORLgSsnIewO1YfTgtSv8LTOO/XBfMfC1T0497nVmDe', 'user'),
(6,  'TechCorp Travel Desk','traveldesk@techcorp.in',      '+91 98300 90001', 'Kolkata',     '$2b$10$jEAR7K9E0OTORLgSsnIewO1YfTgtSv8LTOO/XBfMfC1T0497nVmDe', 'user'),
(7,  'Summit Events',       'events@summit.in',            '+91 97480 90002', 'Durgapur',    '$2b$10$jEAR7K9E0OTORLgSsnIewO1YfTgtSv8LTOO/XBfMfC1T0497nVmDe', 'user'),
(8,  'Priya Sharma',        'priya.sharma@gmail.com',      '+91 98360 77812', 'Durgapur',    '$2b$10$jEAR7K9E0OTORLgSsnIewO1YfTgtSv8LTOO/XBfMfC1T0497nVmDe', 'user'),
(9,  'Koushik Saha',        'koushik.saha@gmail.com',      '+91 94322 89103', 'Kolkata',     '$2b$10$jEAR7K9E0OTORLgSsnIewO1YfTgtSv8LTOO/XBfMfC1T0497nVmDe', 'user'),
(10, 'Nandini Gupta',       'nandini.g@gmail.com',         '+91 98302 33419', 'Siliguri',    '$2b$10$jEAR7K9E0OTORLgSsnIewO1YfTgtSv8LTOO/XBfMfC1T0497nVmDe', 'user'),
(11, 'Biswajit Panda',      'biswajit.panda@gmail.com',    '+91 94370 11298', 'Bhubaneswar', '$2b$10$jEAR7K9E0OTORLgSsnIewO1YfTgtSv8LTOO/XBfMfC1T0497nVmDe', 'user'),
(12, 'Smaranika Mohanty',   'smaranika.m@gmail.com',       '+91 99371 55029', 'Bhubaneswar', '$2b$10$jEAR7K9E0OTORLgSsnIewO1YfTgtSv8LTOO/XBfMfC1T0497nVmDe', 'user'),
(13, 'Vivek Kumar',         'vivek.kumar@gmail.com',       '+91 93341 88721', 'Patna',       '$2b$10$jEAR7K9E0OTORLgSsnIewO1YfTgtSv8LTOO/XBfMfC1T0497nVmDe', 'user'),
(14, 'Aditya Narayan',      'aditya.n@gmail.com',          '+91 94311 40219', 'Ranchi',      '$2b$10$jEAR7K9E0OTORLgSsnIewO1YfTgtSv8LTOO/XBfMfC1T0497nVmDe', 'user'),
(15, 'Prakash Jha',         'prakash.jha@gmail.com',       '+91 98112 77341', 'Patna',       '$2b$10$jEAR7K9E0OTORLgSsnIewO1YfTgtSv8LTOO/XBfMfC1T0497nVmDe', 'user'),
(16, 'Sourav Mondal',       'sourav.m@gmail.com',          '+91 97321 64092', 'Kolkata',     '$2b$10$jEAR7K9E0OTORLgSsnIewO1YfTgtSv8LTOO/XBfMfC1T0497nVmDe', 'user'),
(17, 'Tanushree Pal',       'tanushree.p@gmail.com',       '+91 98309 12456', 'Kolkata',     '$2b$10$jEAR7K9E0OTORLgSsnIewO1YfTgtSv8LTOO/XBfMfC1T0497nVmDe', 'user'),
(18, 'Rajeshwari Singh',    'rajeshwari.s@gmail.com',      '+91 98350 77889', 'Patna',       '$2b$10$jEAR7K9E0OTORLgSsnIewO1YfTgtSv8LTOO/XBfMfC1T0497nVmDe', 'user'),
(19, 'Indranil Roy',        'indranil.roy@gmail.com',      '+91 98301 99123', 'Bardhaman',   '$2b$10$jEAR7K9E0OTORLgSsnIewO1YfTgtSv8LTOO/XBfMfC1T0497nVmDe', 'user'),
(20, 'BusGo Administrator', 'admin@busgo.in',              '+91 98300 00001', 'Kolkata',     '$2b$10$jEAR7K9E0OTORLgSsnIewO1YfTgtSv8LTOO/XBfMfC1T0497nVmDe', 'admin');

-- ---------------------------------------------------------------------
-- Buses (10)
-- ---------------------------------------------------------------------
INSERT INTO buses (bus_id, bus_number, bus_name, operator, bus_type, is_ac, seat_category, total_seats, rating, amenities, image_url) VALUES
(1,  'WB-02-BG-4410', 'Royal Express',       'Royal Express Line',      'AC Sleeper',     1, 'Sleeper', 40, 4.8, JSON_ARRAY('WiFi', 'Charging Point', 'Water Bottle', 'Blanket', 'GPS Tracking'), '/src/assets/images/coach_royal_express_1795413461697.jpg'),
(2,  'WB-04-BG-7721', 'Green Line Travels',  'Green Line Travels',      'AC Seater',      1, 'Seater',  40, 4.7, JSON_ARRAY('WiFi', 'Charging Point', 'Water Bottle', 'Reading Light'), '/src/assets/images/coach_green_line_1795413461347.jpg'),
(3,  'WB-06-BG-3109', 'City Travels',        'City Travels Pvt Ltd',    'Non-AC Seater',  0, 'Seater',  36, 4.4, JSON_ARRAY('Charging Point', 'GPS Tracking', 'Emergency Exit'), '/src/assets/images/coach_city_travels_1795413462102.jpg'),
(4,  'WB-11-BG-8834', 'Bengal Cruiser',      'Bengal Cruiser Corp',     'AC Sleeper',     1, 'Sleeper', 32, 4.9, JSON_ARRAY('WiFi', 'Charging Point', 'Blanket', 'Water Bottle', 'CCTV'), '/src/assets/images/coach_royal_express_1795413461697.jpg'),
(5,  'OR-02-BG-5512', 'Kalinga Metro',       'Kalinga Mobility',        'AC Seater',      1, 'Seater',  40, 4.6, JSON_ARRAY('Charging Point', 'Water Bottle', 'Reading Light', 'GPS Tracking'), '/src/assets/images/coach_city_travels_1795413462102.jpg'),
(6,  'JH-01-BG-2204', 'Eastern Horizon',     'Eastern Horizon Coaches', 'Non-AC Sleeper', 0, 'Sleeper', 36, 4.3, JSON_ARRAY('Charging Point', 'Blanket', 'GPS Tracking'), '/src/assets/images/coach_green_line_1795413461347.jpg'),
(7,  'DL-01-BG-9081', 'Himalayan Volvo',     'Himalayan Fleet Ltd',     'AC Sleeper',     1, 'Sleeper', 40, 4.8, JSON_ARRAY('WiFi', 'Charging Point', 'Blanket', 'Water Bottle', 'Washroom'), '/src/assets/images/coach_royal_express_1795413461697.jpg'),
(8,  'BR-01-BG-6320', 'Deccan Star',         'Deccan Star Travels',     'AC Seater',      1, 'Seater',  32, 4.5, JSON_ARRAY('WiFi', 'Charging Point', 'GPS Tracking', 'Water Bottle'), '/src/assets/images/coach_green_line_1795413461347.jpg'),
(9,  'WB-20-BG-1177', 'Sundarban Express',   'Sundarban Roadways',      'Non-AC Seater',  0, 'Seater',  40, 4.2, JSON_ARRAY('Charging Point', 'Luggage Rack', 'Emergency Exit'), '/src/assets/images/coach_city_travels_1795413462102.jpg'),
(10, 'DL-02-BG-4455', 'Capital Connect',     'Capital Connect Travels', 'AC Sleeper',     1, 'Sleeper', 36, 4.7, JSON_ARRAY('WiFi', 'Charging Point', 'Blanket', 'Water Bottle', 'CCTV'), '/src/assets/images/coach_royal_express_1795413461697.jpg');

-- ---------------------------------------------------------------------
-- Routes (10)
-- ---------------------------------------------------------------------
INSERT INTO routes (route_id, source, destination, stops, distance_km, estimated_duration) VALUES
(1,  'Kolkata',     'Durgapur',    JSON_ARRAY('Kolkata', 'Dankuni', 'Bardhaman', 'Panagarh', 'Durgapur'), 170.00, '3h 00m'),
(2,  'Kolkata',     'Asansol',     JSON_ARRAY('Kolkata', 'Bardhaman', 'Durgapur', 'Raniganj', 'Asansol'), 215.00, '4h 00m'),
(3,  'Kolkata',     'Siliguri',    JSON_ARRAY('Kolkata', 'Krishnanagar', 'Baharampur', 'Malda', 'Raiganj', 'Siliguri'), 560.00, '11h 30m'),
(4,  'Howrah',      'Bhubaneswar', JSON_ARRAY('Howrah', 'Kharagpur', 'Balasore', 'Cuttack', 'Bhubaneswar'), 440.00, '8h 30m'),
(5,  'Kolkata',     'Patna',       JSON_ARRAY('Kolkata', 'Bardhaman', 'Asansol', 'Dhanbad', 'Gaya', 'Patna'), 580.00, '12h 00m'),
(6,  'Howrah',      'Ranchi',      JSON_ARRAY('Howrah', 'Kharagpur', 'Jamshedpur', 'Bundu', 'Ranchi'), 410.00, '8h 00m'),
(7,  'Kolkata',     'Bardhaman',   JSON_ARRAY('Kolkata', 'Dankuni', 'Singur', 'Memari', 'Bardhaman'), 105.00, '2h 00m'),
(8,  'Durgapur',    'Ranchi',      JSON_ARRAY('Durgapur', 'Asansol', 'Purulia', 'Muri', 'Ranchi'), 260.00, '5h 30m'),
(9,  'Patna',       'Delhi',       JSON_ARRAY('Patna', 'Varanasi', 'Prayagraj', 'Kanpur', 'Agra', 'Delhi'), 1020.00, '16h 30m'),
(10, 'Bhubaneswar', 'Kolkata',     JSON_ARRAY('Bhubaneswar', 'Cuttack', 'Bhadrak', 'Balasore', 'Kharagpur', 'Kolkata'), 445.00, '8h 45m');

-- ---------------------------------------------------------------------
-- Schedules (24 dated trips)
-- ---------------------------------------------------------------------
INSERT INTO schedules (schedule_id, bus_id, route_id, journey_date, departure_time, arrival_time, fare, status) VALUES
(1,  1,  1,  '2026-12-25', '08:00:00', '11:00:00',  450.00, 'Scheduled'),
(2,  2,  1,  '2026-12-25', '10:00:00', '13:00:00',  500.00, 'Scheduled'),
(3,  3,  1,  '2026-12-25', '14:00:00', '17:00:00',  400.00, 'Scheduled'),
(4,  4,  1,  '2026-12-25', '18:00:00', '21:00:00',  550.00, 'Scheduled'),
(5,  1,  1,  '2026-12-26', '08:00:00', '11:00:00',  450.00, 'Scheduled'),
(6,  2,  1,  '2026-12-26', '16:00:00', '19:00:00',  500.00, 'Scheduled'),
(7,  5,  2,  '2026-12-25', '07:30:00', '11:30:00',  520.00, 'Scheduled'),
(8,  6,  2,  '2026-12-25', '15:15:00', '19:15:00',  430.00, 'Scheduled'),
(9,  7,  3,  '2026-12-25', '20:30:00', '08:00:00', 1250.00, 'Scheduled'),
(10, 4,  3,  '2026-12-26', '21:00:00', '08:30:00', 1320.00, 'Scheduled'),
(11, 5,  4,  '2026-12-25', '21:30:00', '06:00:00',  950.00, 'Scheduled'),
(12, 1,  4,  '2026-12-27', '22:00:00', '06:30:00',  980.00, 'Scheduled'),
(13, 7,  5,  '2026-12-26', '19:00:00', '07:00:00', 1180.00, 'Scheduled'),
(14, 6,  5,  '2026-12-25', '18:30:00', '06:30:00',  890.00, 'Scheduled'),
(15, 8,  6,  '2026-12-25', '09:00:00', '17:00:00',  780.00, 'Scheduled'),
(16, 2,  6,  '2026-12-27', '11:00:00', '19:00:00',  820.00, 'Scheduled'),
(17, 3,  7,  '2026-12-25', '07:00:00', '09:00:00',  260.00, 'Scheduled'),
(18, 8,  7,  '2026-12-25', '17:30:00', '19:30:00',  310.00, 'Scheduled'),
(19, 6,  8,  '2026-12-26', '08:00:00', '13:30:00',  540.00, 'Scheduled'),
(20, 7,  9,  '2026-12-28', '16:00:00', '08:30:00', 1850.00, 'Scheduled'),
(21, 5,  10, '2026-12-26', '21:00:00', '05:45:00',  940.00, 'Scheduled'),
(22, 2,  1,  '2026-11-28', '09:00:00', '12:00:00',  500.00, 'Departed'),
(23, 9,  1,  '2026-12-27', '11:00:00', '14:00:00',  430.00, 'Scheduled'),
(24, 10, 5,  '2026-12-27', '18:00:00', '06:00:00', 1220.00, 'Scheduled');

-- ---------------------------------------------------------------------
-- Bookings (22)
-- ---------------------------------------------------------------------
INSERT INTO bookings (booking_id, pnr, user_id, schedule_id, total_fare, booking_date, status, seat_numbers) VALUES
(1,  'BG202612250001', 1,  1, 900.00,   '2026-11-18 10:15:00', 'active',    JSON_ARRAY('1A', '1B')),
(2,  'BG202612250002', 2,  1, 900.00,   '2026-11-18 12:40:00', 'active',    JSON_ARRAY('3C', '3D')),
(3,  'BG202612250003', 3,  1, 450.00,   '2026-11-19 08:10:00', 'active',    JSON_ARRAY('5A')),
(4,  'BG202612250004', 4,  2, 1000.00,  '2026-11-19 14:22:00', 'active',    JSON_ARRAY('2C', '2D')),
(5,  'BG202612250005', 5,  3, 400.00,   '2026-11-19 17:05:00', 'active',    JSON_ARRAY('1C')),
(6,  'BG202612250006', 1,  4, 1100.00,  '2026-11-15 09:00:00', 'active',    JSON_ARRAY('1A', '1B')),
(7,  'BG202612250007', 6,  4, 7700.00,  '2026-11-16 11:30:00', 'active',    JSON_ARRAY('1C', '1D', '2A', '2B', '2C', '2D', '3A', '3B', '3C', '3D', '4A', '4B', '4C', '4D')),
(8,  'BG202612250008', 7,  4, 8800.00,  '2026-11-17 15:45:00', 'active',    JSON_ARRAY('5A', '5B', '5C', '5D', '6A', '6B', '6C', '6D', '7A', '7B', '7C', '7D', '8A', '8B', '8C', '8D')),
(9,  'BG202612250009', 8,  4, 550.00,   '2026-11-20 09:15:00', 'active',    JSON_ARRAY()),
(10, 'BG202612250010', 9,  4, 550.00,   '2026-11-20 11:45:00', 'active',    JSON_ARRAY()),
(11, 'BG202612250011', 1,  9, 1250.00,  '2026-11-18 18:00:00', 'active',    JSON_ARRAY('4C')),
(12, 'BG202612250012', 10, 9, 2500.00,  '2026-11-19 10:30:00', 'active',    JSON_ARRAY('2A', '2B')),
(13, 'BG202612250013', 11, 11, 950.00,  '2026-11-17 20:10:00', 'active',    JSON_ARRAY('3A')),
(14, 'BG202612250014', 12, 11, 950.00,  '2026-11-18 09:20:00', 'cancelled', JSON_ARRAY('4A')),
(15, 'BG202612250015', 13, 14, 1780.00, '2026-11-19 16:40:00', 'active',    JSON_ARRAY('1D', '1C')),
(16, 'BG202612250016', 14, 15, 780.00,  '2026-11-20 07:50:00', 'active',    JSON_ARRAY('6A')),
(17, 'BG202612280017', 15, 20, 3700.00, '2026-11-20 14:00:00', 'active',    JSON_ARRAY('5C', '5D')),
(18, 'BG202612250018', 16, 7,  520.00,  '2026-11-21 09:15:00', 'cancelled', JSON_ARRAY('3B')),
(19, 'BG202612260019', 17, 5,  450.00,  '2026-11-21 12:30:00', 'active',    JSON_ARRAY('2A')),
(20, 'BG202612260020', 18, 13, 1180.00, '2026-11-21 15:00:00', 'cancelled', JSON_ARRAY('2B')),
(21, 'BG202611280021', 1,  23, 430.00,  '2026-11-22 08:00:00', 'active',    JSON_ARRAY('6C')),
(22, 'BG202612250022', 19, 17, 260.00,  '2026-11-22 10:20:00', 'active',    JSON_ARRAY('4D'));

-- ---------------------------------------------------------------------
-- Passengers - explicit rows
-- ---------------------------------------------------------------------
INSERT INTO passengers (booking_id, schedule_id, full_name, age, gender, email, phone, seat_number) VALUES
(1,  1, 'Suryadip Das',        22, 'Male',   'suryadip.das@busgo.in',    '+91 98304 51290', '1A'),
(1,  1, 'Ananya Chatterjee',   21, 'Female', 'ananya.c@busgo.in',        '+91 98304 51291', '1B'),
(2,  1, 'Ritwik Sen',          29, 'Male',   'ritwik.sen@gmail.com',     '+91 98741 22019', '3C'),
(2,  1, 'Meghna Sen',          27, 'Female', 'meghna.sen@gmail.com',     '+91 98741 22020', '3D'),
(3,  1, 'Debanjan Mukherjee',  34, 'Male',   'debanjan.m@outlook.com',   '+91 94331 66712', '5A'),
(4,  2, 'Subhajit Roy',        31, 'Male',   'subhajit.roy@gmail.com',   '+91 99032 11904', '2C'),
(4,  2, 'Moumita Roy',         28, 'Female', 'moumita.roy@gmail.com',    '+91 99032 11905', '2D'),
(5,  3, 'Arnab Bose',          41, 'Male',   'arnab.bose@yahoo.in',      '+91 98311 45209', '1C'),
(6,  4, 'Suryadip Das',        23, 'Male',   'suryadip.das@busgo.in',    '+91 98304 51290', '1A'),
(6,  4, 'Rohan Verma',         24, 'Male',   'rohan.verma@gmail.com',    '+91 98304 51299', '1B'),
(9,  4, 'Priya Sharma',        26, 'Female', 'priya.sharma@gmail.com',   '+91 98360 77812', NULL),
(10, 4, 'Koushik Saha',        33, 'Male',   'koushik.saha@gmail.com',   '+91 94322 89103', NULL),
(11, 9, 'Suryadip Das',        22, 'Male',   'suryadip.das@busgo.in',    '+91 98304 51290', '4C'),
(12, 9, 'Nandini Gupta',       29, 'Female', 'nandini.g@gmail.com',      '+91 98302 33419', '2A'),
(12, 9, 'Riya Gupta',          24, 'Female', 'riya.g@gmail.com',         '+91 98302 33420', '2B'),
(13, 11,'Biswajit Panda',      37, 'Male',   'biswajit.panda@gmail.com', '+91 94370 11298', '3A'),
(14, 11,'Smaranika Mohanty',   30, 'Female', 'smaranika.m@gmail.com',    '+91 99371 55029', NULL),
(15, 14,'Vivek Kumar',         28, 'Male',   'vivek.kumar@gmail.com',    '+91 93341 88721', '1D'),
(15, 14,'Shruti Kumari',       25, 'Female', 'shruti.k@gmail.com',       '+91 93341 88722', '1C'),
(16, 15,'Aditya Narayan',      35, 'Male',   'aditya.n@gmail.com',       '+91 94311 40219', '6A'),
(17, 20,'Prakash Jha',         44, 'Male',   'prakash.jha@gmail.com',    '+91 98112 77341', '5C'),
(17, 20,'Sunita Jha',          40, 'Female', 'sunita.jha@gmail.com',     '+91 98112 77342', '5D'),
(18, 7, 'Sourav Mondal',       27, 'Male',   'sourav.m@gmail.com',       '+91 97321 64092', NULL),
(19, 5, 'Tanushree Pal',       23, 'Female', 'tanushree.p@gmail.com',    '+91 98309 12456', '2A'),
(20, 13,'Rajeshwari Singh',    32, 'Female', 'rajeshwari.s@gmail.com',   '+91 98350 77889', NULL),
(21, 23,'Suryadip Das',        22, 'Male',   'suryadip.das@busgo.in',    '+91 98304 51290', '6C'),
(22, 17,'Indranil Roy',        38, 'Male',   'indranil.roy@gmail.com',   '+91 98301 99123', '4D');

-- Passengers for the 14-seat corporate booking on Bengal Cruiser (BK-1007).
INSERT INTO passengers (booking_id, schedule_id, full_name, age, gender, email, phone, seat_number)
WITH RECURSIVE seq(n) AS (
  SELECT 1
  UNION ALL
  SELECT n + 1 FROM seq WHERE n < 14
)
SELECT
  7,
  4,
  CONCAT('TechCorp Delegate ', n),
  26 + (n % 12),
  IF(n % 2 = 1, 'Male', 'Female'),
  CONCAT('delegate', n, '@techcorp.in'),
  CONCAT('+91 98300 ', LPAD(10010 + n - 1, 5, '0')),
  CONCAT(
    CEIL((n + 2) / 4),
    SUBSTRING('ABCD', MOD(n + 2 - 1, 4) + 1, 1)
  )
FROM seq;

-- Passengers for the 16-seat summit group on Bengal Cruiser (BK-1008).
INSERT INTO passengers (booking_id, schedule_id, full_name, age, gender, email, phone, seat_number)
WITH RECURSIVE seq(n) AS (
  SELECT 1
  UNION ALL
  SELECT n + 1 FROM seq WHERE n < 16
)
SELECT
  8,
  4,
  CONCAT('Summit Guest ', n),
  24 + (n % 15),
  IF(n % 3 = 0, 'Female', 'Male'),
  CONCAT('guest', n, '@summit.in'),
  CONCAT('+91 97480 ', LPAD(20010 + n - 1, 5, '0')),
  CONCAT(
    CEIL((n + 16) / 4),
    SUBSTRING('ABCD', MOD(n + 16 - 1, 4) + 1, 1)
  )
FROM seq;

-- ---------------------------------------------------------------------
-- Payments (one per booking; cancelled bookings carry refunded status)
-- ---------------------------------------------------------------------
INSERT INTO payments (payment_id, booking_id, amount, method, transaction_ref, status, paid_at) VALUES
(1,  1,  900.00,  'UPI',         'TXN901245', 'success',  '2026-11-18 10:15:00'),
(2,  2,  900.00,  'Credit Card', 'TXN901262', 'success',  '2026-11-18 12:40:00'),
(3,  3,  450.00,  'Net Banking', 'TXN901279', 'success',  '2026-11-19 08:10:00'),
(4,  4,  1000.00, 'UPI',         'TXN901296', 'success',  '2026-11-19 14:22:00'),
(5,  5,  400.00,  'Debit Card',  'TXN901313', 'success',  '2026-11-19 17:05:00'),
(6,  6,  1100.00, 'UPI',         'TXN901330', 'success',  '2026-11-15 09:00:00'),
(7,  7,  7700.00, 'Net Banking', 'TXN901347', 'success',  '2026-11-16 11:30:00'),
(8,  8,  8800.00, 'Credit Card', 'TXN901364', 'success',  '2026-11-17 15:45:00'),
(9,  9,  550.00,  'UPI',         'TXN901381', 'success',  '2026-11-20 09:15:00'),
(10, 10, 550.00,  'Debit Card',  'TXN901398', 'success',  '2026-11-20 11:45:00'),
(11, 11, 1250.00, 'UPI',         'TXN901415', 'success',  '2026-11-18 18:00:00'),
(12, 12, 2500.00, 'Credit Card', 'TXN901432', 'success',  '2026-11-19 10:30:00'),
(13, 13, 950.00,  'UPI',         'TXN901449', 'success',  '2026-11-17 20:10:00'),
(14, 14, 950.00,  'Debit Card',  'TXN901466', 'refunded', '2026-11-18 09:20:00'),
(15, 15, 1780.00, 'Net Banking', 'TXN901483', 'success',  '2026-11-19 16:40:00'),
(16, 16, 780.00,  'UPI',         'TXN901500', 'success',  '2026-11-20 07:50:00'),
(17, 17, 3700.00, 'Credit Card', 'TXN901517', 'success',  '2026-11-20 14:00:00'),
(18, 18, 520.00,  'UPI',         'TXN901534', 'refunded', '2026-11-21 09:15:00'),
(19, 19, 450.00,  'UPI',         'TXN901551', 'success',  '2026-11-21 12:30:00'),
(20, 20, 1180.00, 'Credit Card', 'TXN901568', 'refunded', '2026-11-21 15:00:00'),
(21, 21, 430.00,  'UPI',         'TXN901585', 'success',  '2026-11-22 08:00:00'),
(22, 22, 260.00,  'Debit Card',  'TXN901602', 'success',  '2026-11-22 10:20:00');

-- ---------------------------------------------------------------------
-- Refunds (3 historical cancellations)
-- ---------------------------------------------------------------------
INSERT INTO refunds (refund_id, booking_id, payment_id, passenger_name, original_fare, cancelled_at, hours_before_departure, refund_percentage, refund_amount, status) VALUES
(1, 14, 14, 'Smaranika Mohanty', 950.00,  '2026-11-20 14:20:00', 847.2, 90.00, 855.00,  'processed'),
(2, 18, 18, 'Sourav Mondal',     520.00,  '2026-11-21 18:10:00', 805.3, 90.00, 468.00,  'processed'),
(3, 20, 20, 'Rajeshwari Singh', 1180.00,  '2026-11-22 09:30:00', 825.5, 90.00, 1062.00, 'processed');

-- ---------------------------------------------------------------------
-- Waiting list (SCH-04 is sold out: 32 of 32 seats booked)
-- ---------------------------------------------------------------------
INSERT INTO waiting_list (waiting_id, booking_id, schedule_id, passenger_name, passenger_phone, passenger_email, requested_seats, position, status, assigned_seats, joined_at) VALUES
(1, 9,  4, 'Priya Sharma', '+91 98360 77812', 'priya.sharma@gmail.com', 1, 1, 'waiting', NULL, '2026-11-20 09:15:00'),
(2, 10, 4, 'Koushik Saha', '+91 94322 89103', 'koushik.saha@gmail.com', 1, 2, 'waiting', NULL, '2026-11-20 11:45:00');

-- =====================================================================
-- BusGo - assignment expansion block (appended by seed.sql)
-- Adds 5 buses, 5 routes, 12 dated trips and 35 bookings so the demo has
-- 15 buses, 15 routes, 36 schedules, 57 bookings and 110 passenger rows.
-- Existing IDs 1-24 and the sold-out SCH-04 scenario are untouched.
-- =====================================================================

-- Additional fleet (buses 11-15)
INSERT INTO buses (bus_id, bus_number, bus_name, operator, bus_type, is_ac, seat_category, total_seats, rating, amenities, image_url) VALUES
(11, 'WB-30-BG-7788', 'Sunrise Voyager', 'Sunrise Travels', 'AC Seater', 1, 'Seater', 40, 4.60, JSON_ARRAY('WiFi', 'Charging Point', 'Water Bottle', 'Reading Light'), '/src/assets/images/coach_green_line_1795413461347.jpg'),
(12, 'OD-05-BG-3344', 'Coastal Express', 'Coastal Mobility', 'Non-AC Seater', 0, 'Seater', 36, 4.30, JSON_ARRAY('Charging Point', 'Luggage Rack', 'Emergency Exit'), '/src/assets/images/coach_city_travels_1795413462102.jpg'),
(13, 'BR-08-BG-9911', 'Ganga Express', 'Ganga Roadlines', 'AC Sleeper', 1, 'Sleeper', 32, 4.70, JSON_ARRAY('WiFi', 'Charging Point', 'Blanket', 'Water Bottle', 'CCTV'), '/src/assets/images/coach_royal_express_1795413461697.jpg'),
(14, 'JH-04-BG-5522', 'Chhota Nagpur Express', 'Plateau Travels', 'Non-AC Sleeper', 0, 'Sleeper', 36, 4.20, JSON_ARRAY('Charging Point', 'Blanket', 'GPS Tracking'), '/src/assets/images/coach_green_line_1795413461347.jpg'),
(15, 'WB-40-BG-6633', 'Heritage Coach', 'Heritage Fleet', 'AC Seater', 1, 'Seater', 32, 4.50, JSON_ARRAY('WiFi', 'Charging Point', 'Water Bottle', 'Reading Light'), '/src/assets/images/coach_green_line_1795413461347.jpg');

-- Additional corridors (routes 11-15)
INSERT INTO routes (route_id, source, destination, stops, distance_km, estimated_duration) VALUES
(11, 'Howrah', 'Durgapur', JSON_ARRAY('Howrah', 'Dankuni', 'Bardhaman', 'Panagarh', 'Durgapur'), 160.00, '2h 50m'),
(12, 'Kolkata', 'Bhubaneswar', JSON_ARRAY('Kolkata', 'Kharagpur', 'Balasore', 'Cuttack', 'Bhubaneswar'), 450.00, '8h 40m'),
(13, 'Siliguri', 'Kolkata', JSON_ARRAY('Siliguri', 'Raiganj', 'Malda', 'Baharampur', 'Krishnanagar', 'Kolkata'), 560.00, '11h 30m'),
(14, 'Ranchi', 'Patna', JSON_ARRAY('Ranchi', 'Bundu', 'Daltonganj', 'Aurangabad', 'Patna'), 330.00, '6h 30m'),
(15, 'Durgapur', 'Kolkata', JSON_ARRAY('Durgapur', 'Panagarh', 'Bardhaman', 'Dankuni', 'Kolkata'), 170.00, '3h 00m');

-- Additional dated trips (schedules 25-36)
INSERT INTO schedules (schedule_id, bus_id, route_id, journey_date, departure_time, arrival_time, fare, status) VALUES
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

-- Additional bookings (23-57) --------------------------------------------
INSERT INTO bookings (booking_id, pnr, user_id, schedule_id, total_fare, booking_date, status, seat_numbers) VALUES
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

-- Passenger manifest for the additional bookings
INSERT INTO passengers (booking_id, schedule_id, full_name, age, gender, email, phone, seat_number) VALUES
(23, 25, 'Ritwik Sen', 29, 'Male', 'ritwik.sen@gmail.com', '+91 98741 22019', '1A'),
(23, 25, 'Meghna Sen', 27, 'Female', 'meghna.sen@gmail.com', '+91 98741 22020', '1B'),
(24, 25, 'Debanjan Mukherjee', 34, 'Male', 'debanjan.m@outlook.com', '+91 94331 66712', '1C'),
(25, 25, 'Subhajit Roy', 31, 'Male', 'subhajit.roy@gmail.com', '+91 99032 11904', '1D'),
(25, 25, 'Moumita Roy', 28, 'Female', 'moumita.roy@gmail.com', '+91 99032 11905', '2A'),
(26, 25, 'Arnab Bose', 41, 'Male', 'arnab.bose@yahoo.in', '+91 98311 45209', NULL),
(27, 25, 'TechCorp Delegate 21', 30, 'Male', 'delegate21@techcorp.in', '+91 98300 10020', '2C'),
(27, 25, 'TechCorp Delegate 22', 28, 'Female', 'delegate22@techcorp.in', '+91 98300 10021', '2D'),
(27, 25, 'TechCorp Delegate 23', 35, 'Male', 'delegate23@techcorp.in', '+91 98300 10022', '3A'),
(28, 26, 'Summit Guest 21', 27, 'Male', 'guest21@summit.in', '+91 97480 20020', '1A'),
(28, 26, 'Summit Guest 22', 33, 'Female', 'guest22@summit.in', '+91 97480 20021', '1B'),
(29, 26, 'Priya Sharma', 26, 'Female', 'priya.sharma@gmail.com', '+91 98360 77812', '1C'),
(30, 26, 'Koushik Saha', 33, 'Male', 'koushik.saha@gmail.com', '+91 94322 89103', '1D'),
(30, 26, 'Rina Saha', 31, 'Female', 'rina.saha@gmail.com', '+91 94322 89104', '2A'),
(31, 26, 'Nandini Gupta', 29, 'Female', 'nandini.g@gmail.com', '+91 98302 33419', NULL),
(32, 27, 'Biswajit Panda', 37, 'Male', 'biswajit.panda@gmail.com', '+91 94370 11298', '1A'),
(33, 27, 'Smaranika Mohanty', 30, 'Female', 'smaranika.m@gmail.com', '+91 99371 55029', '1B'),
(33, 27, 'Rakesh Mohanty', 34, 'Male', 'rakesh.m@gmail.com', '+91 99371 55030', '1C'),
(34, 27, 'Vivek Kumar', 28, 'Male', 'vivek.kumar@gmail.com', '+91 93341 88721', '1D'),
(35, 28, 'Aditya Narayan', 35, 'Male', 'aditya.n@gmail.com', '+91 94311 40219', '1A'),
(35, 28, 'Pooja Narayan', 32, 'Female', 'pooja.n@gmail.com', '+91 94311 40220', '1B'),
(36, 28, 'Prakash Jha', 44, 'Male', 'prakash.jha@gmail.com', '+91 98112 77341', '1C'),
(37, 28, 'Sourav Mondal', 27, 'Male', 'sourav.m@gmail.com', '+91 97321 64092', NULL),
(37, 28, 'Rupa Mondal', 25, 'Female', 'rupa.m@gmail.com', '+91 97321 64093', NULL),
(38, 29, 'Tanushree Pal', 23, 'Female', 'tanushree.p@gmail.com', '+91 98309 12456', '1A'),
(39, 29, 'Rajeshwari Singh', 32, 'Female', 'rajeshwari.s@gmail.com', '+91 98350 77889', '1B'),
(39, 29, 'Amit Singh', 35, 'Male', 'amit.singh@gmail.com', '+91 98350 77890', '1C'),
(40, 29, 'Indranil Roy', 38, 'Male', 'indranil.roy@gmail.com', '+91 98301 99123', '1D'),
(41, 30, 'BusGo Administrator', 40, 'Male', 'admin@busgo.in', '+91 98300 00001', '1A'),
(41, 30, 'Ananya Chatterjee', 21, 'Female', 'ananya.c@busgo.in', '+91 98304 51291', '1B'),
(42, 30, 'Suryadip Das', 22, 'Male', 'suryadip.das@busgo.in', '+91 98304 51290', '1C'),
(43, 31, 'Ritwik Sen', 29, 'Male', 'ritwik.sen@gmail.com', '+91 98741 22019', '1A'),
(44, 31, 'Debanjan Mukherjee', 34, 'Male', 'debanjan.m@outlook.com', '+91 94331 66712', '1B'),
(44, 31, 'Ishita Mukherjee', 30, 'Female', 'ishita.m@outlook.com', '+91 94331 66713', '1C'),
(45, 32, 'Subhajit Roy', 31, 'Male', 'subhajit.roy@gmail.com', '+91 99032 11904', '1A'),
(46, 32, 'Arnab Bose', 41, 'Male', 'arnab.bose@yahoo.in', '+91 98311 45209', NULL),
(46, 32, 'Madhumita Bose', 39, 'Female', 'madhumita.bose@yahoo.in', '+91 98311 45210', NULL),
(47, 33, 'TechCorp Delegate 24', 31, 'Male', 'delegate24@techcorp.in', '+91 98300 10023', '1A'),
(48, 33, 'Summit Guest 23', 29, 'Female', 'guest23@summit.in', '+91 97480 20022', '1B'),
(48, 33, 'Summit Guest 24', 36, 'Male', 'guest24@summit.in', '+91 97480 20023', '1C'),
(49, 34, 'Priya Sharma', 26, 'Female', 'priya.sharma@gmail.com', '+91 98360 77812', '1A'),
(50, 34, 'Koushik Saha', 33, 'Male', 'koushik.saha@gmail.com', '+91 94322 89103', '1B'),
(50, 34, 'Rina Saha', 31, 'Female', 'rina.saha@gmail.com', '+91 94322 89104', '1C'),
(51, 35, 'Nandini Gupta', 29, 'Female', 'nandini.g@gmail.com', '+91 98302 33419', '1A'),
(52, 35, 'Biswajit Panda', 37, 'Male', 'biswajit.panda@gmail.com', '+91 94370 11298', '1B'),
(52, 35, 'Smaranika Mohanty', 30, 'Female', 'smaranika.m@gmail.com', '+91 99371 55029', '1C'),
(53, 36, 'Smaranika Mohanty', 30, 'Female', 'smaranika.m@gmail.com', '+91 99371 55029', '1A'),
(54, 36, 'Vivek Kumar', 28, 'Male', 'vivek.kumar@gmail.com', '+91 93341 88721', '1B'),
(54, 36, 'Neha Kumari', 26, 'Female', 'neha.k@gmail.com', '+91 93341 88722', '1C'),
(55, 1, 'Aditya Narayan', 35, 'Male', 'aditya.n@gmail.com', '+91 94311 40219', '2A'),
(56, 9, 'Prakash Jha', 44, 'Male', 'prakash.jha@gmail.com', '+91 98112 77341', '3A'),
(56, 9, 'Sunita Jha', 40, 'Female', 'sunita.jha@gmail.com', '+91 98112 77342', '3B'),
(57, 15, 'Sourav Mondal', 27, 'Male', 'sourav.m@gmail.com', '+91 97321 64092', '6B');

-- One payment per additional booking
INSERT INTO payments (payment_id, booking_id, amount, method, transaction_ref, status, paid_at) VALUES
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

-- Refunds for the additional cancelled bookings
INSERT INTO refunds (refund_id, booking_id, payment_id, passenger_name, original_fare, cancelled_at, hours_before_departure, refund_percentage, refund_amount, status) VALUES
(4, 26, 26, 'Arnab Bose', 380.00, '2026-12-20 10:00:00', 116.50, 90.00, 342.00, 'processed'),
(5, 31, 31, 'Nandini Gupta', 720.00, '2026-12-22 09:00:00', 83.00, 90.00, 648.00, 'processed'),
(6, 37, 37, 'Sourav Mondal', 1040.00, '2026-12-24 18:00:00', 61.00, 90.00, 936.00, 'processed'),
(7, 46, 46, 'Arnab Bose', 2300.00, '2026-12-28 10:00:00', 32.00, 90.00, 2070.00, 'processed');
