import { config } from '../config/env.js';
import { ApiError } from '../utils/errors.js';

const MYSQL_MESSAGES = {
  ER_DUP_ENTRY: [409, 'That record already exists.', 'DUPLICATE_RECORD'],
  ER_NO_REFERENCED_ROW_2: [400, 'A referenced record does not exist.', 'INVALID_REFERENCE'],
  ER_ROW_IS_REFERENCED_2: [
    409,
    'This record is still referenced by other rows and cannot be removed.',
    'RECORD_IN_USE',
  ],
  ER_CHECK_CONSTRAINT_VIOLATED: [
    400,
    'The value violates a database integrity rule.',
    'CONSTRAINT_VIOLATION',
  ],
  ER_SIGNAL_EXCEPTION: [400, 'The database rejected this operation.', 'DB_RULE_VIOLATION'],
  ER_DATA_TOO_LONG: [400, 'One of the values is too long.', 'VALUE_TOO_LONG'],
  ER_TRUNCATED_WRONG_VALUE: [400, 'One of the values has an invalid format.', 'INVALID_VALUE'],
  ER_ACCESS_DENIED_ERROR: [
    503,
    'The API cannot sign in to MySQL. Check backend/.env credentials.',
    'DB_AUTH_FAILED',
  ],
  ER_BAD_DB_ERROR: [503, 'The BusGo database does not exist. Run the setup SQL.', 'DB_MISSING'],
  ECONNREFUSED: [
    503,
    'MySQL is not reachable. Start the MySQL 8 service and try again.',
    'DB_UNREACHABLE',
  ],
};

function friendlyDuplicateMessage(error) {
  const message = String(error.message || '');
  if (message.includes('uq_passengers_schedule_seat')) {
    return 'That seat is already booked on this schedule.';
  }
  if (message.includes('uq_bookings_pnr')) {
    return 'PNR collision detected. Please retry the booking.';
  }
  if (message.includes('uq_users_email')) {
    return 'An account already exists for that e-mail address.';
  }
  if (message.includes('uq_buses_number')) {
    return 'That bus number is already registered.';
  }
  if (message.includes('uq_routes_corridor')) {
    return 'That source/destination route already exists.';
  }
  if (message.includes('uq_payments_ref')) {
    return 'That transaction reference has already been used.';
  }
  if (message.includes('uq_schedules_bus_slot')) {
    return 'That bus already has a trip at the same date and time.';
  }
  return 'That record conflicts with existing data.';
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: {
      code: 'ROUTE_NOT_FOUND',
      message: `No API route matches ${req.method} ${req.originalUrl}`,
    },
  });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(error, req, res, next) {
  if (error instanceof ApiError) {
    return res.status(error.status).json({
      success: false,
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      },
    });
  }

  const mapped = MYSQL_MESSAGES[error.code];
  if (mapped) {
    let [, message, code] = mapped;
    if (error.code === 'ER_DUP_ENTRY') message = friendlyDuplicateMessage(error);
    if (error.code === 'ER_SIGNAL_EXCEPTION' && error.sqlMessage) {
      message = error.sqlMessage.replace(/^.*?:\s*/, '');
    }
    return res.status(mapped[0]).json({
      success: false,
      error: {
        code,
        message,
        ...(!config.isProduction && error.sqlMessage
          ? { detail: error.sqlMessage }
          : {}),
      },
    });
  }

  if (!config.isProduction) {
    console.error('[api] Unhandled error:', error);
  }

  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred.',
      ...(!config.isProduction ? { detail: error.message } : {}),
    },
  });
}
