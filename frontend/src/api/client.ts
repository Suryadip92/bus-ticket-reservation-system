import {
  Booking,
  Bus,
  Payment,
  Refund,
  Route,
  Schedule,
  UserProfile,
  WaitingListEntry,
} from '../types/busgo';

const TOKEN_KEY = 'busgo_api_token';

const API_BASE = (
  (import.meta.env.VITE_API_URL as string | undefined) || '/api'
).replace(/\/$/, '');

export interface BootstrapData {
  user: UserProfile;
  buses: Bus[];
  routes: Route[];
  schedules: Schedule[];
  bookings: Booking[];
  payments: Payment[];
  refunds: Refund[];
  waitingList: WaitingListEntry[];
  /** Occupied seat labels keyed by schedule id (no passenger data). */
  seatOccupancy: Record<string, string[]>;
}

export interface AuthResult {
  token: string;
  user: UserProfile;
}

export interface AdminStatsData {
  users: number;
  buses: number;
  routes: number;
  schedules: number;
  upcomingTrips: number;
  bookings: number;
  activeBookings: number;
  cancelledBookings: number;
  passengers: number;
  waitingEntries: number;
  grossRevenue: number;
  refundedAmount: number;
  netRevenue: number;
  soldSeats: number;
  offeredSeats: number;
  occupancyRate: number;
  cancellationRate: number;
  refundRatio: number;
}

export interface AdminReportData {
  range: { startDate: string | null; endDate: string | null };
  totals: {
    bookings: number;
    confirmed: number;
    cancellations: number;
    revenue: number;
  };
  summary: {
    avgOccupancy: number;
    overallCancelRate: number;
    totalScheduleRevenue: number;
    matchingSchedules: number;
  };
  daily: Array<{
    date: string;
    bookings: number;
    confirmed: number;
    cancellations: number;
    revenue: number;
  }>;
  monthly: Array<{
    monthKey: string;
    month: string;
    bookings: number;
    confirmed: number;
    cancellations: number;
    cancellationRate: number;
    revenue: number;
  }>;
  routes: Array<{
    routeId: string;
    source: string;
    destination: string;
    trips: number;
    bookings: number;
    confirmed: number;
    cancellations: number;
    cancellationRate: number;
    revenue: number;
  }>;
  routeOccupancy: Array<{
    routeId: string;
    corridor: string;
    shortLabel: string;
    schedulesCount: number;
    totalCapacity: number;
    bookedSeats: number;
    occupancyPct: number;
  }>;
  busiestStations: Array<{
    station: string;
    departures: number;
    arrivals: number;
    totalMovements: number;
    passengerVolume: number;
  }>;
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string): void {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Ignore restricted storage environments.
  }
}

export function clearToken(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore restricted storage environments.
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  auth?: boolean;
  signal?: AbortSignal;
}

export async function apiRequest<T>(
  path: string,
  { method = 'GET', body, auth = true, signal }: RequestOptions = {}
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };

  if (body !== undefined) headers['Content-Type'] = 'application/json';

  if (auth) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Cannot reach the BusGo API. Start the backend server and try again.'
    );
  }

  let payload: any = null;
  const text = await response.text();
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok || payload?.success === false) {
    const error = payload?.error ?? {};
    throw new ApiError(
      response.status,
      error.code || 'API_ERROR',
      error.message || `Request failed with status ${response.status}.`,
      error.details
    );
  }

  return payload?.data as T;
}

export const api = {
  get: <T>(path: string, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'POST', body }),
  put: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'PUT', body }),
  del: <T>(path: string, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'DELETE' }),
};
