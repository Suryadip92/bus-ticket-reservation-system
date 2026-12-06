import React from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Download,
  ListChecks,
  Printer,
  QrCode,
} from 'lucide-react';
import { useBusGo } from '../context/BusGoContext';
import {
  downloadTicketFile,
  formatDateTime,
  formatDisplayDate,
  formatINR,
} from '../utils/formatters';
import { StatusLabel } from '../components/StatusLabel';

export const BookingConfirmationPage: React.FC = () => {
  const { pnr } = useParams<{ pnr: string }>();
  const { bookings, getScheduleDetails, addToast } = useBusGo();

  const booking = bookings.find((b) => b.pnr === pnr);
  const { schedule, bus, route } = getScheduleDetails(booking?.scheduleId || '');

  if (!booking) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-[#0F2942]">
          Ticket PNR not found
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          No booking matches PNR <span className="font-mono font-semibold">{pnr}</span>.
        </p>
        <Link
          to="/my-bookings"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#0F2942] px-5 py-2.5 text-sm font-semibold text-white"
        >
          <span>Go to My Bookings</span>
        </Link>
      </div>
    );
  }

  const isWaiting = booking.status === 'Waiting List';

  const handleDownload = () => {
    downloadTicketFile(booking, bus, route, schedule);
    addToast({
      type: 'success',
      title: 'Ticket downloaded',
      description: `Saved BusGo-Ticket-${booking.pnr}.html`,
    });
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-slate-50 py-10">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        {/* Confirmation Status Header */}
        <div className="no-print mb-6 flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-5">
          {isWaiting ? (
            <Clock className="h-6 w-6 text-amber-600 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="h-6 w-6 text-teal-600 shrink-0 mt-0.5" />
          )}
          <div>
            <h1 className="font-display text-xl font-bold text-[#0F2942]">
              {isWaiting
                ? `Added to Waiting List · Position #${booking.waitingPosition || 1}`
                : booking.status === 'Cancelled'
                ? 'Ticket Cancelled'
                : 'Booking Confirmed'}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {isWaiting
                ? 'You are queued for auto-confirmation if a seat is released by cancellation.'
                : 'Your electronic bus ticket has been generated and stored in the BusGo database.'}
            </p>
          </div>
        </div>

        {/* Commercial Bus Ticket Card */}
        <div className="overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm">
          {/* Ticket Header */}
          <div className="flex flex-col justify-between gap-4 bg-[#0F2942] px-6 py-6 text-white sm:flex-row sm:items-center sm:px-8">
            <div>
              <p className="font-display text-2xl font-extrabold tracking-tight">BusGo</p>
              <p className="mt-0.5 text-xs text-slate-300">
                Official Intercity E-Ticket · {bus?.operator || 'BusGo Fleet'}
              </p>
            </div>
            <div className="rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-left sm:text-right">
              <p className="text-[11px] uppercase tracking-wider text-slate-300">
                PNR Number
              </p>
              <p className="font-mono text-lg font-bold tracking-wider text-white">
                {booking.pnr}
              </p>
            </div>
          </div>

          {/* Ticket Body */}
          <div className="p-6 sm:p-8">
            {/* Route & Timing Strip */}
            <div className="grid grid-cols-1 gap-6 border-b border-dashed border-slate-300 pb-6 sm:grid-cols-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  From
                </p>
                <p className="mt-1 font-display text-xl font-bold text-[#0F2942]">
                  {route?.source || 'Origin'}
                </p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-teal-700 tabular-nums">
                  {schedule?.departureTime || '--:--'}
                </p>
              </div>

              <div className="sm:text-center">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Journey Date
                </p>
                <p className="mt-1 font-display text-lg font-bold text-slate-900 tabular-nums">
                  {schedule ? formatDisplayDate(schedule.journeyDate) : ''}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {bus?.name} · {bus?.busType}
                </p>
              </div>

              <div className="sm:text-right">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  To
                </p>
                <p className="mt-1 font-display text-xl font-bold text-[#0F2942]">
                  {route?.destination || 'Destination'}
                </p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-slate-700 tabular-nums">
                  {schedule?.arrivalTime || '--:--'}
                </p>
              </div>
            </div>

            {/* Key Status Grid */}
            <div className="grid grid-cols-2 gap-4 border-b border-slate-100 py-5 sm:grid-cols-4">
              <div>
                <p className="text-xs text-slate-500">Booking Status</p>
                <div className="mt-1">
                  <StatusLabel status={booking.status} />
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-500">Payment Status</p>
                <div className="mt-1">
                  <StatusLabel status={`${booking.paymentStatus} (${booking.paymentMethod})`} />
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-500">Seat Numbers</p>
                <p className="mt-1 font-mono text-sm font-bold text-[#0F2942]">
                  {booking.seatNumbers.join(', ')}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Total Fare</p>
                <p className="mt-1 font-mono text-base font-bold text-slate-900 tabular-nums">
                  {formatINR(booking.totalFare)}
                </p>
              </div>
            </div>

            {/* Passenger Table */}
            <div className="mt-6">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Passenger Manifest
              </h2>
              <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Seat</th>
                      <th className="px-4 py-2.5 font-semibold">Passenger Name</th>
                      <th className="px-4 py-2.5 font-semibold">Age / Gender</th>
                      <th className="px-4 py-2.5 font-semibold">Phone</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {booking.passengers.map((p, idx) => (
                      <tr key={p.id || idx}>
                        <td className="px-4 py-3 font-mono font-bold text-[#0F2942]">
                          {p.seatNumber}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {p.fullName}
                        </td>
                        <td className="px-4 py-3 text-slate-600 tabular-nums">
                          {p.age} yrs · {p.gender}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums">
                          {p.phone}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Boarding Verification Footer */}
            <div className="mt-6 flex flex-col items-start justify-between gap-4 rounded-xl bg-slate-50 p-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#0F2942]">
                  <QrCode className="h-7 w-7" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    Boarding Pass Verification
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    Issued {formatDateTime(booking.bookingDate)} · Booking ID {booking.id}
                  </p>
                </div>
              </div>
              <p className="text-xs text-slate-500">
                Stops: {route?.stops.join(' → ')}
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="no-print mt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Download className="h-4 w-4 text-teal-600" />
              <span>Download Ticket</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Printer className="h-4 w-4 text-slate-600" />
              <span>Print Ticket</span>
            </button>
          </div>

          <Link
            to="/my-bookings"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#0F2942] px-6 text-sm font-semibold text-white hover:bg-[#163A5C]"
          >
            <ListChecks className="h-4 w-4" />
            <span>Go to My Bookings</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
