-- =====================================================================
-- BusGo - secondary indexes for search, reporting and queue scans
-- Run after schema.sql. (Primary/unique/FK indexes are created inline
-- in schema.sql; this file adds workload-specific secondary indexes.)
-- =====================================================================

USE busgo_db;

ALTER TABLE users
  ADD INDEX idx_users_city (city),
  ADD INDEX idx_users_role (role);

ALTER TABLE buses
  ADD INDEX idx_buses_type_rating (bus_type, rating);

ALTER TABLE routes
  ADD INDEX idx_routes_source (source);

ALTER TABLE schedules
  ADD INDEX idx_schedules_fare (fare);

ALTER TABLE passengers
  ADD INDEX idx_passengers_name (full_name);

ALTER TABLE waiting_list
  ADD INDEX idx_waiting_joined (joined_at);
