import { Booking, Bus, Route, Schedule, SeatCell } from '../types/busgo';

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(isoStr: string): string {
  if (!isoStr) return '';
  const date = new Date(isoStr);
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function parseTimeToMinutes(timeStr: string): number {
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return 0;
  let hours = parseInt(match[1], 10);
  const mins = parseInt(match[2], 10);
  const meridiem = match[3].toUpperCase();
  if (meridiem === 'PM' && hours !== 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  return hours * 60 + mins;
}

export function getDepartureBucket(
  timeStr: string
): 'morning' | 'afternoon' | 'evening' | 'night' {
  const mins = parseTimeToMinutes(timeStr);
  if (mins >= 300 && mins < 720) return 'morning'; // 05:00 AM - 11:59 AM
  if (mins >= 720 && mins < 1020) return 'afternoon'; // 12:00 PM - 04:59 PM
  if (mins >= 1020 && mins < 1260) return 'evening'; // 05:00 PM - 08:59 PM
  return 'night'; // 09:00 PM - 04:59 AM
}

export function computeJourneyDuration(dep: string, arr: string): string {
  const depMins = parseTimeToMinutes(dep);
  let arrMins = parseTimeToMinutes(arr);
  if (arrMins <= depMins) arrMins += 24 * 60;
  const diff = arrMins - depMins;
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  return `${h}h ${m.toString().padStart(2, '0')}m`;
}

export function buildDepartureDate(journeyDate: string, departureTime: string): Date {
  const [y, m, d] = journeyDate.split('-').map(Number);
  const mins = parseTimeToMinutes(departureTime);
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  return new Date(y, m - 1, d, hours, remMins, 0, 0);
}

/**
 * Demo Refund Policy:
 * - More than 24 hours before departure: 90% refund
 * - 12–24 hours before departure: 75% refund
 * - 4–12 hours before departure: 50% refund
 * - Less than 4 hours before departure: 0% refund
 */
export function calculateRefund(
  journeyDate: string,
  departureTime: string,
  originalFare: number,
  cancellationTime: Date = new Date()
): {
  hoursBeforeDeparture: number;
  refundPercentage: number;
  refundAmount: number;
  tierLabel: string;
} {
  const depDate = buildDepartureDate(journeyDate, departureTime);
  const diffMs = depDate.getTime() - cancellationTime.getTime();
  const hoursBeforeDeparture = Math.max(0, Math.round((diffMs / (1000 * 60 * 60)) * 10) / 10);

  let refundPercentage = 0;
  let tierLabel = 'Less than 4 hrs before departure (0%)';

  if (hoursBeforeDeparture > 24) {
    refundPercentage = 90;
    tierLabel = 'More than 24 hrs before departure (90%)';
  } else if (hoursBeforeDeparture >= 12) {
    refundPercentage = 75;
    tierLabel = '12–24 hrs before departure (75%)';
  } else if (hoursBeforeDeparture >= 4) {
    refundPercentage = 50;
    tierLabel = '4–12 hrs before departure (50%)';
  }

  const refundAmount = Math.round((originalFare * refundPercentage) / 100);
  return {
    hoursBeforeDeparture,
    refundPercentage,
    refundAmount,
    tierLabel,
  };
}

export function generateSeatNumbersForBus(totalSeats: number): string[] {
  const cols = ['A', 'B', 'C', 'D'];
  const seats: string[] = [];
  const rows = Math.ceil(totalSeats / 4);
  for (let r = 1; r <= rows; r++) {
    for (let c = 0; c < 4; c++) {
      if (seats.length < totalSeats) {
        seats.push(`${r}${cols[c]}`);
      }
    }
  }
  return seats;
}

const LADIES_ROWS = new Set([2, 4]);

export function buildSeatLayout(
  totalSeats: number,
  bookedSeatNumbers: string[]
): SeatCell[] {
  const bookedSet = new Set(bookedSeatNumbers);
  const cols = ['A', 'B', 'C', 'D'];
  const rows = Math.ceil(totalSeats / 4);
  const cells: SeatCell[] = [];
  let count = 0;

  for (let r = 1; r <= rows; r++) {
    for (let c = 0; c < 4; c++) {
      if (count >= totalSeats) break;
      const seatNumber = `${r}${cols[c]}`;
      const isWindow = c === 0 || c === 3;
      const isLadiesDesignated = LADIES_ROWS.has(r) && (c === 0 || c === 1);
      const isBooked = bookedSet.has(seatNumber);

      cells.push({
        seatNumber,
        row: r,
        col: c,
        isWindow,
        isLadiesDesignated,
        status: isBooked ? 'booked' : isLadiesDesignated ? 'ladies' : 'available',
      });
      count++;
    }
  }

  return cells;
}

export function generateUniquePNR(
  journeyDate: string,
  existingBookings: Booking[]
): string {
  const datePart = journeyDate.replace(/-/g, '') || '20261225';
  const prefix = `BG${datePart}`;
  const existingPnrs = new Set(existingBookings.map((b) => b.pnr));
  let seq = existingBookings.length + 1;
  while (true) {
    const candidate = `${prefix}${seq.toString().padStart(4, '0')}`;
    if (!existingPnrs.has(candidate)) {
      return candidate;
    }
    seq++;
  }
}

export function downloadTicketFile(
  booking: Booking,
  bus: Bus | undefined,
  route: Route | undefined,
  schedule: Schedule | undefined
): void {
  const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>BusGo E-Ticket - ${booking.pnr}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; background: #f8fafc; color: #0f172a; padding: 32px; }
  .ticket { max-width: 720px; margin: 0 auto; background: #fff; border: 1px solid #cbd5e1; border-radius: 12px; overflow: hidden; }
  .header { background: #0f2942; color: #fff; padding: 24px 32px; display: flex; justify-content: space-between; align-items: center; }
  .brand { font-size: 24px; font-weight: 800; letter-spacing: -0.02em; }
  .pnr { font-family: monospace; font-size: 16px; background: rgba(255,255,255,0.12); padding: 6px 12px; border-radius: 6px; }
  .body { padding: 28px 32px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; margin-bottom: 24px; }
  .label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: #64748b; margin-bottom: 4px; }
  .val { font-size: 15px; font-weight: 600; color: #0f172a; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; }
  th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid #e2e8f0; font-size: 14px; }
  th { background: #f8fafc; color: #475569; font-weight: 600; }
  .footer { background: #f8fafc; padding: 16px 32px; border-top: 1px dashed #cbd5e1; font-size: 12px; color: #64748b; display: flex; justify-content: space-between; }
</style>
</head>
<body>
  <div class="ticket">
    <div class="header">
      <div>
        <div class="brand">BusGo</div>
        <div style="font-size:12px;opacity:0.8;margin-top:2px;">Official Intercity E-Ticket</div>
      </div>
      <div class="pnr">PNR: ${booking.pnr}</div>
    </div>
    <div class="body">
      <div class="grid">
        <div>
          <div class="label">Route</div>
          <div class="val">${route ? `${route.source} to ${route.destination}` : 'Intercity Express'}</div>
        </div>
        <div>
          <div class="label">Journey Date</div>
          <div class="val">${schedule ? formatDisplayDate(schedule.journeyDate) : ''}</div>
        </div>
        <div>
          <div class="label">Bus & Operator</div>
          <div class="val">${bus ? `${bus.name} (${bus.busType})` : ''}</div>
        </div>
        <div>
          <div class="label">Departure · Arrival</div>
          <div class="val">${schedule ? `${schedule.departureTime} · ${schedule.arrivalTime}` : ''}</div>
        </div>
        <div>
          <div class="label">Booking Status</div>
          <div class="val">${booking.status}</div>
        </div>
        <div>
          <div class="label">Total Fare & Payment</div>
          <div class="val">${formatINR(booking.totalFare)} (${booking.paymentStatus} · ${booking.paymentMethod})</div>
        </div>
      </div>
      <div class="label">Passenger Manifest</div>
      <table>
        <thead>
          <tr><th>Seat</th><th>Passenger Name</th><th>Age / Gender</th><th>Contact</th></tr>
        </thead>
        <tbody>
          ${booking.passengers
            .map(
              (p) =>
                `<tr><td><strong>${p.seatNumber}</strong></td><td>${p.fullName}</td><td>${p.age} / ${p.gender}</td><td>${p.phone}</td></tr>`
            )
            .join('')}
        </tbody>
      </table>
    </div>
    <div class="footer">
      <span>Please arrive at the boarding point 20 minutes prior to departure.</span>
      <span>Booked on ${formatDateTime(booking.bookingDate)}</span>
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `BusGo-Ticket-${booking.pnr}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
