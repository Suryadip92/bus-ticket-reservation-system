export type BusType =
  | 'AC Sleeper'
  | 'AC Seater'
  | 'Non-AC Sleeper'
  | 'Non-AC Seater';

export type SeatCategory = 'Sleeper' | 'Seater';

export interface Bus {
  id: string;
  busNumber: string;
  name: string;
  operator: string;
  busType: BusType;
  isAC: boolean;
  seatCategory: SeatCategory;
  totalSeats: number;
  rating: number;
  amenities: string[];
  image: string;
}

export interface Route {
  id: string;
  source: string;
  destination: string;
  stops: string[];
  distanceKm: number;
  estimatedDuration: string;
}

export type ScheduleStatus = 'Scheduled' | 'Departed' | 'Cancelled';

export interface Schedule {
  id: string;
  busId: string;
  routeId: string;
  journeyDate: string; // YYYY-MM-DD
  departureTime: string; // e.g. "08:00 AM"
  arrivalTime: string; // e.g. "11:00 AM"
  fare: number;
  status: ScheduleStatus;
  /** Waiting-list queue length supplied by the API (aggregate, no PII). */
  waitingCount?: number;
}

export interface Passenger {
  id: string;
  fullName: string;
  age: number;
  gender: 'Male' | 'Female' | 'Other';
  email: string;
  phone: string;
  seatNumber: string;
}

export type BookingStatus = 'Confirmed' | 'Cancelled' | 'Waiting List';
export type PaymentStatus = 'Paid' | 'Refunded' | 'Pending';
export type PaymentMethod = 'UPI' | 'Debit Card' | 'Credit Card' | 'Net Banking';

export interface Booking {
  id: string;
  pnr: string;
  scheduleId: string;
  userId: string;
  passengers: Passenger[];
  seatNumbers: string[];
  totalFare: number;
  bookingDate: string;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  waitingPosition?: number;
}

export interface Payment {
  id: string;
  bookingId: string;
  pnr: string;
  amount: number;
  method: PaymentMethod;
  transactionRef: string;
  status: 'Success' | 'Refunded' | 'Pending';
  paidAt: string;
}

export interface Refund {
  id: string;
  bookingId: string;
  pnr: string;
  passengerName: string;
  originalFare: number;
  cancelledAt: string;
  hoursBeforeDeparture: number;
  refundPercentage: number;
  refundAmount: number;
  status: 'Processed' | 'Pending';
}

export interface WaitingListEntry {
  id: string;
  bookingId: string;
  pnr: string;
  scheduleId: string;
  passengerName: string;
  passengerPhone: string;
  passengerEmail: string;
  passengers: Passenger[];
  requestedSeats: number;
  position: number;
  status: 'Waiting' | 'Confirmed' | 'Cancelled';
  assignedSeats?: string[];
  joinedAt: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  role: 'Customer' | 'Admin';
}

export interface CheckoutDraft {
  scheduleId: string;
  selectedSeats: string[];
  isWaitingList: boolean;
  passengers: Passenger[];
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  description?: string;
}

export interface SeatCell {
  seatNumber: string;
  row: number;
  col: number;
  isWindow: boolean;
  isLadiesDesignated: boolean;
  status: 'available' | 'booked' | 'ladies';
}
