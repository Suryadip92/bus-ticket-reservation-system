import { badRequest } from './errors.js';

/**
 * The React UI uses stable, readable identifiers (USR-01, SCH-01, BK-1001).
 * MySQL uses compact unsigned integers with foreign keys. These helpers are
 * the single translation point between both worlds.
 */
export const CODES = {
  user: { prefix: 'USR', offset: 0, width: 2 },
  bus: { prefix: 'BUS', offset: 0, width: 2 },
  route: { prefix: 'RT', offset: 0, width: 2 },
  schedule: { prefix: 'SCH', offset: 0, width: 2 },
  booking: { prefix: 'BK', offset: 1000, width: 4 },
  passenger: { prefix: 'PAX', offset: 100, width: 3 },
  payment: { prefix: 'PAY', offset: 5000, width: 4 },
  refund: { prefix: 'REF', offset: 3000, width: 4 },
  waiting: { prefix: 'WL', offset: 2000, width: 4 },
};

export function formatCode(kind, id) {
  const spec = CODES[kind];
  if (!spec) throw new Error(`Unknown code kind: ${kind}`);
  const value = Number(id);
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`Invalid ${kind} id: ${id}`);
  }
  return `${spec.prefix}-${String(value + spec.offset).padStart(spec.width, '0')}`;
}

export function parseCode(kind, value) {
  const spec = CODES[kind];
  if (!spec) throw new Error(`Unknown code kind: ${kind}`);
  if (value === null || value === undefined || value === '') return null;

  if (typeof value === 'number' && Number.isInteger(value)) {
    return value;
  }

  const raw = String(value).trim();
  if (/^\d+$/.test(raw)) return Number(raw);

  const match = raw.match(new RegExp(`^${spec.prefix}-(\\d+)$`, 'i'));
  if (!match) return null;
  return Number(match[1]) - spec.offset;
}

export function requireCode(kind, value, label = kind) {
  const id = parseCode(kind, value);
  if (!Number.isInteger(id) || id <= 0) {
    throw badRequest(`Invalid ${label} identifier.`);
  }
  return id;
}
