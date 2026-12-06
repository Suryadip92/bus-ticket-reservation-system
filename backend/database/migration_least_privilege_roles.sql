-- =====================================================================
-- BusGo - SAFE least-privilege MySQL role migration (existing server)
-- ---------------------------------------------------------------------
-- Run once as a MySQL administrator (root) against an EXISTING server
-- where busgo_app@localhost already has its password in backend/.env.
-- Unlike setup_user.sql, this script does NOT overwrite busgo_app's
-- existing password; it only creates the least-privilege roles, creates
-- busgo_report@localhost if missing, revokes ALL PRIVILEGES from
-- busgo_app@localhost, and attaches the active roles.
--
-- Replace CHANGE_ME_REPORT_DB_PASSWORD before executing.
-- =====================================================================

CREATE ROLE IF NOT EXISTS 'busgo_read_role';
CREATE ROLE IF NOT EXISTS 'busgo_write_role';
CREATE ROLE IF NOT EXISTS 'busgo_execute_role';

GRANT SELECT ON busgo_db.* TO 'busgo_read_role';
GRANT INSERT, UPDATE, DELETE ON busgo_db.* TO 'busgo_write_role';
GRANT EXECUTE ON busgo_db.* TO 'busgo_execute_role';

CREATE USER IF NOT EXISTS 'busgo_report'@'localhost'
  IDENTIFIED BY 'CHANGE_ME_REPORT_DB_PASSWORD';

-- Remove legacy ALL PRIVILEGES before attaching least-privilege roles.
REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'busgo_app'@'localhost';
REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'busgo_report'@'localhost';

GRANT 'busgo_read_role', 'busgo_write_role', 'busgo_execute_role'
  TO 'busgo_app'@'localhost';

GRANT 'busgo_read_role', 'busgo_execute_role'
  TO 'busgo_report'@'localhost';

SET DEFAULT ROLE ALL TO 'busgo_app'@'localhost';
SET DEFAULT ROLE ALL TO 'busgo_report'@'localhost';

FLUSH PRIVILEGES;

-- Verify effective grants for both accounts:
SHOW GRANTS FOR 'busgo_app'@'localhost';
SHOW GRANTS FOR 'busgo_report'@'localhost';
