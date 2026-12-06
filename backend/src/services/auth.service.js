import bcrypt from 'bcrypt';
import { pool } from '../config/database.js';
import { config } from '../config/env.js';
import { signToken } from '../middleware/auth.js';
import { badRequest, forbidden, notFound, unauthorized } from '../utils/errors.js';
import { mapUser } from '../utils/mappers.js';

const USER_COLUMNS = `
  user_id, full_name, email, phone, city, role, created_at, updated_at
`;

function normaliseEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export async function login({ email, password }) {
  const normalized = normaliseEmail(email);
  const [rows] = await pool.query(
    `SELECT ${USER_COLUMNS}, password_hash FROM users WHERE email = ? LIMIT 1`,
    [normalized]
  );

  if (rows.length === 0) throw unauthorized('Invalid e-mail or password.');

  const user = rows[0];
  const matches = await bcrypt.compare(String(password || ''), user.password_hash);
  if (!matches) throw unauthorized('Invalid e-mail or password.');

  return {
    token: signToken(user),
    user: mapUser(user),
  };
}

/**
 * Demo-only account switcher used by the existing Profile page. It is
 * disabled unless ALLOW_DEMO_LOGIN=true and the e-mail is allow-listed.
 */
export async function demoLogin({ email }) {
  if (!config.demo.allowLogin) {
    throw forbidden('Demo sign-in is disabled on this server.');
  }

  const normalized = normaliseEmail(email);
  if (!config.demo.emails.includes(normalized)) {
    throw forbidden('That account is not enabled for demo sign-in.');
  }

  const [rows] = await pool.query(
    `SELECT ${USER_COLUMNS} FROM users WHERE email = ? LIMIT 1`,
    [normalized]
  );

  if (rows.length === 0) throw notFound('Demo account not found.');

  return {
    token: signToken(rows[0]),
    user: mapUser(rows[0]),
  };
}

export async function register({ fullName, email, phone, city, password }) {
  const normalized = normaliseEmail(email);
  if (String(password || '').length < 8) {
    throw badRequest('Password must contain at least 8 characters.');
  }

  const hash = await bcrypt.hash(String(password), 10);
  const [result] = await pool.query(
    `INSERT INTO users (full_name, email, phone, city, password_hash, role)
     VALUES (?, ?, ?, ?, ?, 'user')`,
    [String(fullName).trim(), normalized, String(phone).trim(), String(city).trim(), hash]
  );

  const [rows] = await pool.query(
    `SELECT ${USER_COLUMNS} FROM users WHERE user_id = ?`,
    [result.insertId]
  );

  return {
    token: signToken(rows[0]),
    user: mapUser(rows[0]),
  };
}

export async function getProfile(userId) {
  const [rows] = await pool.query(
    `SELECT ${USER_COLUMNS} FROM users WHERE user_id = ? LIMIT 1`,
    [userId]
  );
  if (rows.length === 0) throw notFound('Account not found.');
  return mapUser(rows[0]);
}

export async function updateProfile(userId, input) {
  const fields = [];
  const values = [];

  if (input.name !== undefined) {
    const name = String(input.name).trim();
    if (name.length < 2) throw badRequest('Full name is too short.');
    fields.push('full_name = ?');
    values.push(name);
  }
  if (input.email !== undefined) {
    const email = normaliseEmail(input.email);
    if (!email.includes('@')) throw badRequest('Enter a valid e-mail address.');
    fields.push('email = ?');
    values.push(email);
  }
  if (input.phone !== undefined) {
    const phone = String(input.phone).trim();
    if (phone.length < 6) throw badRequest('Enter a valid phone number.');
    fields.push('phone = ?');
    values.push(phone);
  }
  if (input.city !== undefined) {
    fields.push('city = ?');
    values.push(String(input.city).trim());
  }

  if (fields.length === 0) throw badRequest('No profile fields were supplied.');

  values.push(userId);
  await pool.query(`UPDATE users SET ${fields.join(', ')} WHERE user_id = ?`, values);

  const [rows] = await pool.query(
    `SELECT ${USER_COLUMNS} FROM users WHERE user_id = ?`,
    [userId]
  );

  return {
    token: signToken(rows[0]),
    user: mapUser(rows[0]),
  };
}
