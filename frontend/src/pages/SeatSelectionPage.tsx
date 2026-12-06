import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Clock,
  Disc,
  DoorOpen,
  Info,
  Users,
} from 'lucide-react';
import { useBusGo } from '../context/BusGoContext';
import {
  buildSeatLayout,
  computeJourneyDuration,
  formatDisplayDate,
  formatINR,
} from '../utils/formatters';
import { SeatCell } from '../types/busgo';

export const SeatSelectionPage: React.FC = () => {
  const { scheduleId } = useParams<{ scheduleId: string }>();
  const navigate = useNavigate();
  const {
    getScheduleDetails,
    getBookedSeatsForSchedule,
    waitingList,
    setCheckoutDraft,
    addToast,
  } = useBusGo();

  const { schedule, bus, route } = getScheduleDetails(scheduleId || '');
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [waitingSeatCount, setWaitingSeatCount] = useState<number>(1);

  const bookedSeats = useMemo(
    () => (schedule ? getBookedSeatsForSchedule(schedule.id) : []),
    [schedule, getBookedSeatsForSchedule]
  );

  const seatCells = useMemo(() => {
    if (!bus) return [];
    return buildSeatLayout(bus.totalSeats, bookedSeats);
  }, [bus, bookedSeats]);

  const rows = useMemo(() => {
    const grouped: Record<number, SeatCell[]> = {};
    for (const cell of seatCells) {
      if (!grouped[cell.row]) grouped[cell.row] = [];
      grouped[cell.row].push(cell);
    }
    return Object.entries(grouped)
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([, cells]) => cells);
  }, [seatCells]);

  if (!schedule || !bus || !route) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-[#0F2942]">
          Schedule not found
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          The requested bus schedule may have been removed or rescheduled.
        </p>
        <Link
          to="/search"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#0F2942] px-5 py-2.5 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Bus Search</span>
        </Link>
      </div>
    );
  }

  const availableCount = Math.max(0, bus.totalSeats - bookedSeats.length);
  const isSoldOut = availableCount === 0;
  const activeWaitingEntries = waitingList.filter(
    (w) => w.scheduleId === schedule.id && w.status === 'Waiting'
  );
  const nextWaitingPos = activeWaitingEntries.length + 1;

  const toggleSeat = (cell: SeatCell) => {
    if (cell.status === 'booked') return;

    if (selectedSeats.includes(cell.seatNumber)) {
      setSelectedSeats((prev) => prev.filter((s) => s !== cell.seatNumber));
      return;
    }

    if (selectedSeats.length >= 6) {
      addToast({
        type: 'warning',
        title: 'Maximum 6 seats allowed',
        description: 'You can reserve up to 6 seats in a single PNR booking.',
      });
      return;
    }

    setSelectedSeats((prev) => [...prev, cell.seatNumber]);
  };

  const handleContinue = () => {
    if (isSoldOut) {
      const wlPlaceholders = Array.from({ length: waitingSeatCount }, (_, i) => `WL-${nextWaitingPos + i}`);
      setCheckoutDraft({
        scheduleId: schedule.id,
        selectedSeats: wlPlaceholders,
        isWaitingList: true,
        passengers: [],
      });
      navigate('/passenger-details');
      return;
    }

    if (selectedSeats.length === 0) {
      addToast({
        type: 'warning',
        title: 'Select at least one seat',
        description: 'Tap any green or pink seat in the coach diagram to continue.',
      });
      return;
    }

    setCheckoutDraft({
      scheduleId: schedule.id,
      selectedSeats,
      isWaitingList: false,
      passengers: [],
    });
    navigate('/passenger-details');
  };

  const totalFare = isSoldOut
    ? waitingSeatCount * schedule.fare
    : selectedSeats.length * schedule.fare;

  return (
    <div className="min-h-screen bg-slate-50 py-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0F2942]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to search results</span>
        </button>

        {/* Trip Header Banner */}
        <div className="mb-8 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <p className="text-xs font-medium text-slate-500">
                {bus.busType} · {bus.operator} · {formatDisplayDate(schedule.journeyDate)}
              </p>
              <h1 className="mt-1 font-display text-2xl font-bold text-[#0F2942]">
                {bus.name} — {route.source} to {route.destination}
              </h1>
              <p className="mt-1.5 flex flex-wrap items-center gap-3 text-sm text-slate-600 tabular-nums">
                <span>
                  Departure: <strong className="text-slate-900">{schedule.departureTime}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Arrival: <strong className="text-slate-900">{schedule.arrivalTime}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-teal-600" />
                  {computeJourneyDuration(schedule.departureTime, schedule.arrivalTime)}
                </span>
              </p>
            </div>
            <div className="text-left md:text-right">
              <p className="text-xs text-slate-500">Seat Fare</p>
              <p className="font-mono text-2xl font-bold text-[#0F2942] tabular-nums">
                {formatINR(schedule.fare)}
              </p>
              <p
                className={`mt-0.5 text-xs font-semibold tabular-nums ${
                  isSoldOut ? 'text-amber-700' : 'text-emerald-700'
                }`}
              >
                {isSoldOut
                  ? 'All seats are booked'
                  : `${availableCount} of ${bus.totalSeats} seats available`}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left: Top-View Coach Layout OR Sold Out Waiting List Card */}
          <div className="lg:col-span-7">
            <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-7">
              <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0F2942]">
                    Coach Interior Seat Map (Top View)
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Select up to 6 seats. Window seats are located on Columns A and D.
                  </p>
                </div>
              </div>

              {/* Color Legend */}
              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg bg-slate-50 px-4 py-3 text-xs font-medium text-slate-700">
                <span className="inline-flex items-center gap-2">
                  <span className="h-4 w-4 rounded border border-emerald-700 bg-emerald-600" />
                  Available
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-4 w-4 rounded border border-slate-400 bg-slate-300" />
                  Booked
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-4 w-4 rounded border border-blue-700 bg-blue-600" />
                  Selected
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-4 w-4 rounded border border-pink-600 bg-pink-500" />
                  Ladies Seat
                </span>
                <span className="inline-flex items-center gap-1 text-slate-500">
                  <span className="rounded border border-slate-300 px-1 text-[10px] font-mono">
                    W
                  </span>
                  Window
                </span>
              </div>

              {isSoldOut && (
                <div className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-sm font-bold text-amber-900">
                        All seats are booked for this schedule
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-amber-800">
                        All {bus.totalSeats} seats on {bus.name} are currently confirmed. You can join the waiting list at position{' '}
                        <strong className="font-mono">WL #{nextWaitingPos}</strong>. If a confirmed passenger cancels, the first waiting-list passenger is automatically promoted and assigned the released seat.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Realistic Bus Shell (Top-View Perspective) */}
              <div className="mx-auto mt-6 max-w-md rounded-3xl border-2 border-slate-300 bg-slate-50 p-5 shadow-inner">
                {/* Windshield & Front Cabin */}
                <div className="mb-4 rounded-t-2xl border border-slate-300 bg-white px-4 py-3">
                  <div className="mb-2 h-1.5 w-full rounded-full bg-slate-200" title="Front Windshield" />
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                    <span className="inline-flex items-center gap-1.5 text-teal-700">
                      <DoorOpen className="h-4 w-4" />
                      Front Entrance
                    </span>
                    <span className="text-[11px] uppercase tracking-wider text-slate-400">
                      Front Section
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[#0F2942]">
                      <Disc className="h-4 w-4" />
                      Driver
                    </span>
                  </div>
                </div>

                {/* Column Headers */}
                <div className="mb-2 grid grid-cols-5 gap-2 px-1 text-center font-mono text-[11px] font-semibold text-slate-400">
                  <span>A (W)</span>
                  <span>B</span>
                  <span>AISLE</span>
                  <span>C</span>
                  <span>D (W)</span>
                </div>

                {/* Rows */}
                <div className="space-y-2.5">
                  {rows.map((rowCells, rowIdx) => {
                    const leftSeats = rowCells.filter((c) => c.col < 2);
                    const rightSeats = rowCells.filter((c) => c.col >= 2);

                    const renderSeatBtn = (cell: SeatCell) => {
                      const isSelected = selectedSeats.includes(cell.seatNumber);
                      const isBooked = cell.status === 'booked';
                      const isLadies = cell.status === 'ladies';

                      let colorClass =
                        'border-emerald-700 bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer';
                      if (isBooked) {
                        colorClass =
                          'border-slate-300 bg-slate-300 text-slate-500 cursor-not-allowed';
                      } else if (isSelected) {
                        colorClass =
                          'border-blue-800 bg-blue-600 text-white ring-2 ring-blue-300 cursor-pointer';
                      } else if (isLadies) {
                        colorClass =
                          'border-pink-600 bg-pink-500 text-white hover:bg-pink-600 cursor-pointer';
                      }

                      return (
                        <button
                          key={cell.seatNumber}
                          type="button"
                          disabled={isBooked}
                          onClick={() => toggleSeat(cell)}
                          aria-label={`Seat ${cell.seatNumber}${
                            cell.isWindow ? ' Window' : ''
                          }${isLadies ? ' Ladies Seat' : ''}${
                            isBooked ? ' Booked' : isSelected ? ' Selected' : ' Available'
                          }`}
                          title={`Seat ${cell.seatNumber} · ${
                            cell.isWindow ? 'Window' : 'Aisle'
                          }${isLadies ? ' · Ladies Seat' : ''}`}
                          className={`relative flex h-12 flex-col items-center justify-center rounded-lg border font-mono text-xs font-semibold transition-all duration-150 ${colorClass}`}
                        >
                          <span>{cell.seatNumber}</span>
                          {cell.isWindow && (
                            <span className="text-[9px] font-normal opacity-90">W</span>
                          )}
                        </button>
                      );
                    };

                    return (
                      <div key={rowIdx} className="grid grid-cols-5 items-center gap-2">
                        {leftSeats.map(renderSeatBtn)}
                        <div className="flex h-12 items-center justify-center font-mono text-[10px] text-slate-400">
                          {rowIdx + 1}
                        </div>
                        {rightSeats.map(renderSeatBtn)}
                      </div>
                    );
                  })}
                </div>

                {/* Rear Cabin Marker */}
                <div className="mt-5 rounded-b-xl border border-slate-200 bg-slate-100 py-2 text-center text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Rear Emergency Exit · {bus.seatCategory} Deck
                </div>
              </div>
            </div>
          </div>

          {/* Right: Booking / Waiting List Summary Sidebar */}
          <div className="lg:col-span-5">
            <div className="sticky top-24 rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-lg font-bold text-[#0F2942]">
                {isSoldOut ? 'Waiting List Request' : 'Reservation Summary'}
              </h2>

              <div className="mt-4 space-y-3 border-b border-slate-100 pb-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Route</span>
                  <span className="font-semibold text-slate-900">
                    {route.source} → {route.destination}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Journey Date</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatDisplayDate(schedule.journeyDate)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Bus</span>
                  <span className="font-semibold text-slate-900">{bus.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Base Fare</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatINR(schedule.fare)} / seat
                  </span>
                </div>
              </div>

              {isSoldOut ? (
                <div className="mt-5 space-y-4">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Current Queue Status
                    </p>
                    <p className="mt-1 flex items-center gap-2 text-sm font-bold text-[#0F2942] tabular-nums">
                      <Users className="h-4 w-4 text-amber-600" />
                      <span>
                        {activeWaitingEntries.length} passenger(s) waiting · Your position: WL #{nextWaitingPos}
                      </span>
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="wl-seats"
                      className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
                    >
                      Number of Waiting List Seats
                    </label>
                    <select
                      id="wl-seats"
                      value={waitingSeatCount}
                      onChange={(e) => setWaitingSeatCount(Number(e.target.value))}
                      className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900"
                    >
                      {[1, 2, 3].map((num) => (
                        <option key={num} value={num}>
                          {num} Seat{num > 1 ? 's' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <div className="mt-5">
                  <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <span>Selected Seats ({selectedSeats.length}/6)</span>
                    {selectedSeats.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedSeats([])}
                        className="text-teal-700 hover:underline normal-case font-medium"
                      >
                        Clear selection
                      </button>
                    )}
                  </div>

                  {selectedSeats.length === 0 ? (
                    <p className="mt-3 rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
                      No seats selected yet. Click available green or pink seats on the coach layout.
                    </p>
                  ) : (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {selectedSeats.map((seat) => (
                        <button
                          key={seat}
                          type="button"
                          onClick={() =>
                            setSelectedSeats((prev) => prev.filter((s) => s !== seat))
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 font-mono text-xs font-semibold text-blue-800 hover:bg-blue-100"
                        >
                          <span>Seat {seat}</span>
                          <span aria-hidden="true">×</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {selectedSeats.some((s) =>
                    seatCells.find((c) => c.seatNumber === s && c.isLadiesDesignated)
                  ) && (
                    <p className="mt-3 flex items-start gap-2 rounded-lg bg-pink-50 p-3 text-xs text-pink-800">
                      <Info className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>
                        You selected a designated Ladies Seat. Please ensure a female traveler occupies this seat.
                      </span>
                    </p>
                  )}
                </div>
              )}

              <div className="mt-6 border-t border-slate-200 pt-5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-600">Total Fare</span>
                  <span className="font-mono text-2xl font-bold text-[#0F2942] tabular-nums">
                    {formatINR(totalFare)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleContinue}
                  className={`mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold text-white transition-colors ${
                    isSoldOut
                      ? 'bg-amber-600 hover:bg-amber-700'
                      : 'bg-teal-600 hover:bg-teal-700'
                  }`}
                >
                  <span>
                    {isSoldOut
                      ? 'Continue to Waiting List Details'
                      : 'Continue to Passenger Details'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
