import jwt from 'jsonwebtoken';
import { pool } from '../config/database.js';
import { config } from '../config/env.js';
import { forbidden, unauthorized } from '../utils/errors.js';

const SAFE_USER_COLUMNS = `
  user_id, full_name, email, phone, city, role, created_at, updated_at
`;

export function signToken(user) {
  return jwt.sign(
    { sub: user.user_id, role: user.role, email: user.email },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn }
  );
}

function extractToken(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  return header.slice('Bearer '.length).trim() || null;
}

export async function authenticate(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) throw unauthorized();

    let payload;
    try {
      payload = jwt.verify(token, config.jwt.secret);
    } catch {
      throw unauthorized('Session is invalid or has expired.');
    }

    const [rows] = await pool.query(
      `SELECT ${SAFE_USER_COLUMNS} FROM users WHERE user_id = ? LIMIT 1`,
      [payload.sub]
    );

    if (rows.length === 0) throw unauthorized('Account no longer exists.');
    req.user = rows[0];
    next();
  } catch (error) {
    next(error);
  }
}

export function requireAdmin(req, res, next) {
  if (!req.user) return next(unauthorized());
  if (req.user.role !== 'admin') {
    return next(forbidden('Administrator access is required.'));
  }
  return next();
}

export function canAccessOwner(req, ownerUserId) {
  return req.user?.role === 'admin' || Number(req.user?.user_id) === Number(ownerUserId);
}
