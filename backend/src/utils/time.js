import { badRequest } from './errors.js';

/** "08:00:00" / "8:00" -> "08:00 AM" (what the React UI renders). */
export function to12Hour(value) {
  if (value === null || value === undefined || value === '') return '';
  const match = String(value)
    .trim()
    .match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return String(value);

  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isInteger(hours) || hours < 0 || hours > 23 || minutes > 59) {
    return String(value);
  }

  const meridiem = hours >= 12 ? 'PM' : 'AM';
  hours %= 12;
  if (hours === 0) hours = 12;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${meridiem}`;
}

/** "08:00 AM" / "8:00" / "08:00:00" -> "08:00:00" for MySQL TIME. */
export function toSqlTime(value) {
  if (value === null || value === undefined || value === '') {
    throw badRequest('Time is required.');
  }

  const raw = String(value).trim().toUpperCase();
  const twelve = raw.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  const twentyFour = raw.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);

  let hours;
  let minutes;
  let seconds = 0;

  if (twelve) {
    hours = Number(twelve[1]);
    minutes = Number(twelve[2]);
    if (hours < 1 || hours > 12) throw badRequest('Invalid 12-hour clock time.');
    if (twelve[3] === 'PM' && hours !== 12) hours += 12;
    if (twelve[3] === 'AM' && hours === 12) hours = 0;
  } else if (twentyFour) {
    hours = Number(twentyFour[1]);
    minutes = Number(twentyFour[2]);
    seconds = Number(twentyFour[3] || 0);
  } else {
    throw badRequest('Time must be HH:MM or hh:mm AM/PM.');
  }

  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59 ||
    seconds < 0 ||
    seconds > 59
  ) {
    throw badRequest('Time is outside the allowed range.');
  }

  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function timeParts(value) {
  const match = String(value).match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return { hours: 0, minutes: 0, seconds: 0 };
  return {
    hours: Number(match[1]),
    minutes: Number(match[2]),
    seconds: Number(match[3] || 0),
  };
}

export function toDateOnly(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const raw = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
}

export function toIsoDateTime(value) {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) return value.toISOString();

  const raw = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(raw)) {
    return `${raw.replace(' ', 'T')}.000Z`;
  }
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export function parseDateInput(value) {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) return value;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** Local wall-clock DATETIME, used for cancellation/refund timestamps. */
export function toMySqlDateTime(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  );
}

export function buildDepartureDate(journeyDate, departureTime) {
  const [year, month, day] = toDateOnly(journeyDate).split('-').map(Number);
  const { hours, minutes, seconds } = timeParts(toSqlTime(departureTime));
  return new Date(year, month - 1, day, hours, minutes, seconds, 0);
}
