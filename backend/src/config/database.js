import mysql from 'mysql2/promise';
import { config } from './env.js';

export const pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  waitForConnections: true,
  connectionLimit: config.db.connectionLimit,
  queueLimit: 0,
  charset: 'utf8mb4_unicode_ci',
  dateStrings: true,
  decimalNumbers: true,
  multipleStatements: false,
  timezone: 'Z',
  // Local MySQL 8 uses caching_sha2_password. Fetching the RSA key is safe
  // on a loopback connection; use TLS if the database is remote.
  allowPublicKeyRetrieval: true,
});

/**
 * Runs a unit of work on one pooled connection inside a real MySQL
 * transaction. Any thrown error triggers a rollback, then the original
 * error is re-thrown to the API error handler.
 */
export async function withTransaction(work) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    try {
      await connection.rollback();
    } catch {
      // Preserve the original database error.
    }
    throw error;
  } finally {
    connection.release();
  }
}

export async function verifyConnection() {
  const [rows] = await pool.query('SELECT DATABASE() AS db, VERSION() AS version');
  return rows[0];
}

export async function closePool() {
  await pool.end();
}
