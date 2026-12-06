-- =====================================================================
-- BusGo - database, least-privilege roles and application accounts
-- Run this block once as a MySQL administrator (root) in Workbench.
--
-- Replace the two CHANGE_ME placeholders below with strong local
-- passwords. Put the busgo_app password in backend/.env and never commit
-- either real password.
--
-- Account / role model
--   busgo_read_role     SELECT on busgo_db.*              (reporting base)
--   busgo_write_role    INSERT, UPDATE, DELETE on busgo_db.*
--   busgo_execute_role  EXECUTE on busgo_db.*             (stored routines)
--   busgo_app@localhost runtime API account: read + write + execute
--   busgo_report@localhost reporting account: read + execute only
--
-- The explicit REVOKE is important: older setup scripts granted
-- ALL PRIVILEGES to busgo_app, and re-running GRANT alone would leave
-- those excessive privileges in place.
-- =====================================================================

CREATE DATABASE IF NOT EXISTS busgo_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Roles (privilege containers, not login accounts)
-- ---------------------------------------------------------------------
CREATE ROLE IF NOT EXISTS 'busgo_read_role';
CREATE ROLE IF NOT EXISTS 'busgo_write_role';
CREATE ROLE IF NOT EXISTS 'busgo_execute_role';

GRANT SELECT ON busgo_db.* TO 'busgo_read_role';
GRANT INSERT, UPDATE, DELETE ON busgo_db.* TO 'busgo_write_role';
GRANT EXECUTE ON busgo_db.* TO 'busgo_execute_role';

-- ---------------------------------------------------------------------
-- Login accounts
-- ---------------------------------------------------------------------
CREATE USER IF NOT EXISTS 'busgo_app'@'localhost'
  IDENTIFIED BY 'CHANGE_ME_APP_DB_PASSWORD';

CREATE USER IF NOT EXISTS 'busgo_report'@'localhost'
  IDENTIFIED BY 'CHANGE_ME_REPORT_DB_PASSWORD';

ALTER USER 'busgo_app'@'localhost'
  IDENTIFIED BY 'CHANGE_ME_APP_DB_PASSWORD';

ALTER USER 'busgo_report'@'localhost'
  IDENTIFIED BY 'CHANGE_ME_REPORT_DB_PASSWORD';

-- Remove the old direct ALL PRIVILEGES grant before attaching roles.
-- The global form is used because it also clears table/routine grants and
-- does not fail when one of the accounts has no grants yet.
REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'busgo_app'@'localhost';
REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'busgo_report'@'localhost';

-- Attach least-privilege roles and make them active by default.
GRANT 'busgo_read_role', 'busgo_write_role', 'busgo_execute_role'
  TO 'busgo_app'@'localhost';

GRANT 'busgo_read_role', 'busgo_execute_role'
  TO 'busgo_report'@'localhost';

SET DEFAULT ROLE ALL TO 'busgo_app'@'localhost';
SET DEFAULT ROLE ALL TO 'busgo_report'@'localhost';

FLUSH PRIVILEGES;
