import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Download,
  Eye,
  Search,
  Ticket,
  X,
  XCircle,
} from 'lucide-react';
import { useBusGo } from '../context/BusGoContext';
import {
  buildDepartureDate,
  calculateRefund,
  downloadTicketFile,
  formatDisplayDate,
  formatINR,
} from '../utils/formatters';
import { Booking } from '../types/busgo';
import { StatusLabel } from '../components/StatusLabel';

export const MyBookingsPage: React.FC = () => {
  const {
    bookings,
    refunds,
    waitingList,
    user,
    getScheduleDetails,
    cancelBooking,
    addToast,
  } = useBusGo();

  const [scope, setScope] = useState<'mine' | 'all'>('mine');
  const [statusFilter, setStatusFilter] = useState<
    'All' | 'Confirmed' | 'Waiting List' | 'Cancelled'
  >('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [simHoursBefore, setSimHoursBefore] = useState<'actual' | '16' | '6' | '2'>('actual');

  const visibleBookings = useMemo(() => {
    return bookings
      .filter((b) => {
        if (scope === 'mine' && b.userId !== user.id) return false;
        if (statusFilter !== 'All' && b.status !== statusFilter) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const { bus, route } = getScheduleDetails(b.scheduleId);
          const matchPnr = b.pnr.toLowerCase().includes(q);
          const matchBus = bus?.name.toLowerCase().includes(q);
          const matchRoute =
            route && `${route.source} ${route.destination}`.toLowerCase().includes(q);
          const matchPax = b.passengers.some((p) =>
            p.fullName.toLowerCase().includes(q)
          );
          if (!matchPnr && !matchBus && !matchRoute && !matchPax) return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          new Date(b.bookingDate).getTime() - new Date(a.bookingDate).getTime()
      );
  }, [bookings, scope, user.id, statusFilter, searchQuery, getScheduleDetails]);

  const getEffectiveCancelDate = (booking: Booking): Date => {
    if (simHoursBefore === 'actual') return new Date();
    const { schedule } = getScheduleDetails(booking.scheduleId);
    if (!schedule) return new Date();
    const dep = buildDepartureDate(schedule.journeyDate, schedule.departureTime);
    const hrs = Number(simHoursBefore);
    return new Date(dep.getTime() - hrs * 60 * 60 * 1000);
  };

  const confirmCancellation = async () => {
    if (!cancelTarget) return;
    const effectiveDate = getEffectiveCancelDate(cancelTarget);
    await cancelBooking(cancelTarget.id, effectiveDate);
    setCancelTarget(null);
    setSimHoursBefore('actual');
  };

  const renderCancelModal = () => {
    if (!cancelTarget) return null;
    const { schedule, bus, route } = getScheduleDetails(cancelTarget.scheduleId);
    const effectiveDate = getEffectiveCancelDate(cancelTarget);
    const refundPreview = schedule
      ? calculateRefund(
          schedule.journeyDate,
          schedule.departureTime,
          cancelTarget.totalFare,
          effectiveDate
        )
      : {
          hoursBeforeDeparture: 48,
          refundPercentage: 90,
          refundAmount: Math.round(cancelTarget.totalFare * 0.9),
          tierLabel: 'More than 24 hrs before departure (90%)',
        };

    const nextWaiting = waitingList
      .filter(
        (w) =>
          w.scheduleId === cancelTarget.scheduleId &&
          w.status === 'Waiting' &&
          w.requestedSeats <= cancelTarget.seatNumbers.length
      )
      .sort((a, b) => a.position - b.position)[0];

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cancel-modal-title"
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      >
        <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-5 w-5 text-red-600 shrink-0" />
              <h2
                id="cancel-modal-title"
                className="font-display text-lg font-bold text-[#0F2942]"
              >
                Confirm Ticket Cancellation
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setCancelTarget(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-4 space-y-4 text-sm">
            <div className="rounded-xl bg-slate-50 p-4">
              <div className="flex justify-between">
                <span className="text-slate-500">PNR</span>
                <span className="font-mono font-bold text-[#0F2942]">
                  {cancelTarget.pnr}
                </span>
              </div>
              <div className="mt-1.5 flex justify-between">
                <span className="text-slate-500">Route & Bus</span>
                <span className="font-semibold text-slate-900">
                  {route ? `${route.source} → ${route.destination}` : ''} · {bus?.name}
                </span>
              </div>
              <div className="mt-1.5 flex justify-between">
                <span className="text-slate-500">Seats to Release</span>
                <span className="font-mono font-semibold text-slate-900">
                  {cancelTarget.seatNumbers.join(', ')}
                </span>
              </div>
            </div>

            {/* Demo Refund Policy Tier Simulator */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Demo Refund Policy Timing Check
              </label>
              <select
                value={simHoursBefore}
                onChange={(e) =>
                  setSimHoursBefore(e.target.value as typeof simHoursBefore)
                }
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800"
              >
                <option value="actual">
                  Current Clock ({refundPreview.hoursBeforeDeparture > 24 ? '>24h' : `${refundPreview.hoursBeforeDeparture}h`} before departure)
                </option>
                <option value="16">Simulate 16 hrs before departure (75% refund)</option>
                <option value="6">Simulate 6 hrs before departure (50% refund)</option>
                <option value="2">Simulate 2 hrs before departure (0% refund)</option>
              </select>
            </div>

            <div className="rounded-xl border border-slate-200 p-4 space-y-2">
              <div className="flex justify-between text-xs text-slate-600">
                <span>Policy Tier (Demo Refund Policy)</span>
                <span className="font-medium text-slate-900">{refundPreview.tierLabel}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-600">
                <span>Original Fare</span>
                <span className="font-mono tabular-nums">
                  {formatINR(cancelTarget.totalFare)}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-2 text-sm font-bold text-[#0F2942]">
                <span>Estimated Refund ({refundPreview.refundPercentage}%)</span>
                <span className="font-mono text-teal-700 tabular-nums">
                  {formatINR(refundPreview.refundAmount)}
                </span>
              </div>
            </div>

            {cancelTarget.status === 'Confirmed' && nextWaiting && (
              <div className="rounded-xl border border-teal-200 bg-teal-50 p-3.5 text-xs text-teal-900">
                <strong>Waiting List Impact:</strong> Releasing Seat{' '}
                <span className="font-mono font-semibold">
                  {cancelTarget.seatNumbers.join(', ')}
                </span>{' '}
                will automatically confirm waiting-list passenger{' '}
                <strong>{nextWaiting.passengerName}</strong> (PNR {nextWaiting.pnr}).
              </div>
            )}
          </div>

          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setCancelTarget(null)}
              className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Keep Ticket
            </button>
            <button
              type="button"
              onClick={confirmCancellation}
              className="h-10 rounded-lg bg-red-600 px-5 text-sm font-semibold text-white hover:bg-red-700"
            >
              Confirm Cancellation
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 py-8">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#0F2942] sm:text-3xl">
              My Bookings
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Manage confirmed e-tickets, track waiting-list positions, download passes, or cancel with instant refund calculation.
            </p>
          </div>

          {/* Scope switcher for demo convenience */}
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setScope('mine')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                scope === 'mine'
                  ? 'bg-[#0F2942] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              My Account ({user.name.split(' ')[0]})
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                scope === 'all'
                  ? 'bg-[#0F2942] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All System PNRs ({bookings.length})
            </button>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="mt-6 flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
          <div className="flex flex-wrap gap-1.5 rounded-lg bg-slate-100 p-1">
            {(['All', 'Confirmed', 'Waiting List', 'Cancelled'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  statusFilter === tab
                    ? 'bg-white text-[#0F2942] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search PNR, bus, route, passenger..."
              className="h-10 w-full rounded-lg border border-slate-300 pl-9 pr-3 text-xs text-slate-900 focus:border-[#0F2942] focus:outline-none"
            />
          </div>
        </div>

        {/* Bookings List */}
        <div className="mt-6 space-y-4">
          {visibleBookings.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
              <Ticket className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 font-display text-lg font-bold text-[#0F2942]">
                No bookings found
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Try another status tab or reserve seats on an upcoming departure.
              </p>
              <Link
                to="/search?from=Kolkata&to=Durgapur&date=2026-12-25"
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
              >
                Search Buses
              </Link>
            </div>
          ) : (
            visibleBookings.map((booking) => {
              const { schedule, bus, route } = getScheduleDetails(booking.scheduleId);
              const refundRec = refunds.find((r) => r.bookingId === booking.id);

              return (
                <article
                  key={booking.id}
                  className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
                >
                  <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span className="font-mono text-sm font-bold text-[#0F2942]">
                        {booking.pnr}
                      </span>
                      <span className="text-xs text-slate-400">·</span>
                      <StatusLabel status={booking.status} />
                      <span className="text-xs text-slate-400">·</span>
                      <span className="text-xs font-medium text-slate-600">
                        Payment: {booking.paymentStatus} ({booking.paymentMethod})
                      </span>
                    </div>

                    <span className="font-mono text-lg font-bold text-[#0F2942] tabular-nums">
                      {formatINR(booking.totalFare)}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-4">
                    <div>
                      <p className="text-xs text-slate-500">Bus & Type</p>
                      <p className="mt-0.5 text-sm font-semibold text-slate-900">
                        {bus?.name || 'Bus'}
                      </p>
                      <p className="text-xs text-slate-500">{bus?.busType}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Route</p>
                      <p className="mt-0.5 text-sm font-semibold text-slate-900">
                        {route ? `${route.source} → ${route.destination}` : 'Intercity'}
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {schedule
                          ? `${schedule.departureTime} – ${schedule.arrivalTime}`
                          : ''}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Journey Date</p>
                      <p className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                        {schedule ? formatDisplayDate(schedule.journeyDate) : ''}
                      </p>
                      <p className="text-xs text-slate-500">
                        {booking.passengers.map((p) => p.fullName).join(', ')}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">
                        {booking.status === 'Waiting List'
                          ? 'Waiting Position'
                          : 'Seat Numbers'}
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-bold text-teal-700">
                        {booking.seatNumbers.join(', ')}
                      </p>
                      {refundRec && (
                        <p className="mt-0.5 text-xs font-medium text-sky-700 tabular-nums">
                          Refunded {formatINR(refundRec.refundAmount)} ({refundRec.refundPercentage}%)
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                    <Link
                      to={`/confirmation/${booking.pnr}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>View Ticket</span>
                    </Link>

                    <button
                      type="button"
                      onClick={() => {
                        downloadTicketFile(booking, bus, route, schedule);
                        addToast({
                          type: 'success',
                          title: 'Ticket downloaded',
                          description: `Saved BusGo-Ticket-${booking.pnr}.html`,
                        });
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5 text-teal-600" />
                      <span>Download</span>
                    </button>

                    {booking.status !== 'Cancelled' && (
                      <button
                        type="button"
                        onClick={() => setCancelTarget(booking)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Cancel Ticket</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>

      {renderCancelModal()}
    </div>
  );
};
