import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  Clock,
  Filter,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Star,
  Users,
} from 'lucide-react';
import { CITIES } from '../data/referenceData';
import { useBusGo } from '../context/BusGoContext';
import {
  computeJourneyDuration,
  formatDisplayDate,
  formatINR,
  getDepartureBucket,
  parseTimeToMinutes,
} from '../utils/formatters';
import { Bus, Route, Schedule } from '../types/busgo';

interface EnrichedSchedule {
  schedule: Schedule;
  bus: Bus;
  route: Route;
  availableSeats: number;
  duration: string;
}

export const SearchResultsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { schedules, buses, routes, getAvailableSeatsCount, waitingList } = useBusGo();

  const initialFrom = searchParams.get('from') || 'Kolkata';
  const initialTo = searchParams.get('to') || 'Durgapur';
  const initialDate = searchParams.get('date') || '2026-12-25';
  const initialShowAll = searchParams.get('showAll') === '1';

  const [fromCity, setFromCity] = useState(initialFrom);
  const [toCity, setToCity] = useState(initialTo);
  const [journeyDate, setJourneyDate] = useState(initialDate);
  const [showAllSchedules, setShowAllSchedules] = useState(initialShowAll);

  useEffect(() => {
    const pFrom = searchParams.get('from');
    const pTo = searchParams.get('to');
    const pDate = searchParams.get('date');
    const pAll = searchParams.get('showAll') === '1';
    if (pFrom) setFromCity(pFrom);
    if (pTo) setToCity(pTo);
    if (pDate) setJourneyDate(pDate);
    setShowAllSchedules(pAll);
  }, [searchParams]);

  // Filters
  const [acFilter, setAcFilter] = useState<'all' | 'ac' | 'non-ac'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'Sleeper' | 'Seater'>('all');
  const [timeBuckets, setTimeBuckets] = useState<string[]>([]);
  const [selectedOperators, setSelectedOperators] = useState<string[]>([]);
  const [maxFare, setMaxFare] = useState<number>(2000);
  const [sortBy, setSortBy] = useState<'departure' | 'fare-asc' | 'fare-desc' | 'rating' | 'seats'>(
    'departure'
  );
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const allOperators = useMemo(
    () => Array.from(new Set(buses.map((b) => b.operator))).sort(),
    [buses]
  );

  const enrichedAll: EnrichedSchedule[] = useMemo(() => {
    return schedules
      .filter((s) => s.status === 'Scheduled')
      .map((schedule) => {
        const bus = buses.find((b) => b.id === schedule.busId);
        const route = routes.find((r) => r.id === schedule.routeId);
        if (!bus || !route) return null;
        return {
          schedule,
          bus,
          route,
          availableSeats: getAvailableSeatsCount(schedule.id),
          duration: computeJourneyDuration(schedule.departureTime, schedule.arrivalTime),
        };
      })
      .filter((item): item is EnrichedSchedule => item !== null);
  }, [schedules, buses, routes, getAvailableSeatsCount]);

  const filteredResults = useMemo(() => {
    return enrichedAll
      .filter((item) => {
        if (!showAllSchedules) {
          const matchesFrom =
            !fromCity || item.route.source.toLowerCase() === fromCity.toLowerCase();
          const matchesTo =
            !toCity || item.route.destination.toLowerCase() === toCity.toLowerCase();
          const matchesDate = !journeyDate || item.schedule.journeyDate === journeyDate;
          if (!matchesFrom || !matchesTo || !matchesDate) return false;
        }

        if (acFilter === 'ac' && !item.bus.isAC) return false;
        if (acFilter === 'non-ac' && item.bus.isAC) return false;

        if (categoryFilter !== 'all' && item.bus.seatCategory !== categoryFilter) {
          return false;
        }

        if (timeBuckets.length > 0) {
          const bucket = getDepartureBucket(item.schedule.departureTime);
          if (!timeBuckets.includes(bucket)) return false;
        }

        if (
          selectedOperators.length > 0 &&
          !selectedOperators.includes(item.bus.operator)
        ) {
          return false;
        }

        if (item.schedule.fare > maxFare) return false;

        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'fare-asc':
            return a.schedule.fare - b.schedule.fare;
          case 'fare-desc':
            return b.schedule.fare - a.schedule.fare;
          case 'rating':
            return b.bus.rating - a.bus.rating;
          case 'seats':
            return b.availableSeats - a.availableSeats;
          case 'departure':
          default:
            if (a.schedule.journeyDate !== b.schedule.journeyDate) {
              return a.schedule.journeyDate.localeCompare(b.schedule.journeyDate);
            }
            return (
              parseTimeToMinutes(a.schedule.departureTime) -
              parseTimeToMinutes(b.schedule.departureTime)
            );
        }
      });
  }, [
    enrichedAll,
    showAllSchedules,
    fromCity,
    toCity,
    journeyDate,
    acFilter,
    categoryFilter,
    timeBuckets,
    selectedOperators,
    maxFare,
    sortBy,
  ]);

  const handleModifySearch = (e: React.FormEvent) => {
    e.preventDefault();
    setShowAllSchedules(false);
    setSearchParams({
      from: fromCity,
      to: toCity,
      date: journeyDate,
    });
  };

  const toggleTimeBucket = (bucket: string) => {
    setTimeBuckets((prev) =>
      prev.includes(bucket) ? prev.filter((b) => b !== bucket) : [...prev, bucket]
    );
  };

  const toggleOperator = (operator: string) => {
    setSelectedOperators((prev) =>
      prev.includes(operator) ? prev.filter((o) => o !== operator) : [...prev, operator]
    );
  };

  const resetFilters = () => {
    setAcFilter('all');
    setCategoryFilter('all');
    setTimeBuckets([]);
    setSelectedOperators([]);
    setMaxFare(2000);
  };

  const filterSidebarContent = (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#0F2942]">
          <Filter className="h-4 w-4 text-teal-600" />
          <span>Filters</span>
        </h2>
        <button
          type="button"
          onClick={resetFilters}
          className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline"
        >
          <RotateCcw className="h-3 w-3" />
          <span>Reset</span>
        </button>
      </div>

      {/* AC / Non-AC */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Climate Control
        </p>
        <div className="mt-2.5 grid grid-cols-3 gap-1.5 rounded-lg bg-slate-100 p-1">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'ac', label: 'AC' },
              { id: 'non-ac', label: 'Non-AC' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setAcFilter(opt.id)}
              className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
                acFilter === opt.id
                  ? 'bg-white text-[#0F2942] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sleeper / Seater */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Coach Layout
        </p>
        <div className="mt-2.5 grid grid-cols-3 gap-1.5 rounded-lg bg-slate-100 p-1">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'Sleeper', label: 'Sleeper' },
              { id: 'Seater', label: 'Seater' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setCategoryFilter(opt.id)}
              className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
                categoryFilter === opt.id
                  ? 'bg-white text-[#0F2942] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Departure Time */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Departure Time
        </p>
        <div className="mt-2.5 space-y-2">
          {[
            { id: 'morning', label: 'Morning (05:00 AM – 12:00 PM)' },
            { id: 'afternoon', label: 'Afternoon (12:00 PM – 05:00 PM)' },
            { id: 'evening', label: 'Evening (05:00 PM – 09:00 PM)' },
            { id: 'night', label: 'Night (After 09:00 PM)' },
          ].map((slot) => (
            <label
              key={slot.id}
              className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700"
            >
              <input
                type="checkbox"
                checked={timeBuckets.includes(slot.id)}
                onChange={() => toggleTimeBucket(slot.id)}
                className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
              />
              <span className="text-xs">{slot.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Price Range */}
      <div>
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Max Fare
          </p>
          <span className="font-mono text-xs font-semibold text-[#0F2942] tabular-nums">
            Up to {formatINR(maxFare)}
          </span>
        </div>
        <input
          type="range"
          min={250}
          max={2000}
          step={50}
          value={maxFare}
          onChange={(e) => setMaxFare(Number(e.target.value))}
          className="mt-3 w-full accent-teal-600"
        />
        <div className="mt-1 flex justify-between text-[11px] text-slate-400 tabular-nums">
          <span>₹250</span>
          <span>₹2,000</span>
        </div>
      </div>

      {/* Bus Operators */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Bus Operator
        </p>
        <div className="mt-2.5 space-y-2 max-h-48 overflow-y-auto pr-1">
          {allOperators.map((op) => (
            <label
              key={op}
              className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-700"
            >
              <input
                type="checkbox"
                checked={selectedOperators.includes(op)}
                onChange={() => toggleOperator(op)}
                className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
              />
              <span>{op}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Compact Search Bar Header */}
      <section className="border-b border-slate-200 bg-[#0F2942] py-6 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <form
            onSubmit={handleModifySearch}
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end"
          >
            <div className="lg:col-span-3">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                From
              </label>
              <div className="relative mt-1">
                <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-teal-400" />
                <select
                  value={fromCity}
                  onChange={(e) => setFromCity(e.target.value)}
                  className="h-11 w-full rounded-lg border border-slate-600 bg-[#163A5C] pl-9 pr-3 text-sm font-medium text-white focus:border-teal-400 focus:outline-none"
                >
                  {CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="lg:col-span-3">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                To
              </label>
              <div className="relative mt-1">
                <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-teal-400" />
                <select
                  value={toCity}
                  onChange={(e) => setToCity(e.target.value)}
                  className="h-11 w-full rounded-lg border border-slate-600 bg-[#163A5C] pl-9 pr-3 text-sm font-medium text-white focus:border-teal-400 focus:outline-none"
                >
                  {CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="lg:col-span-3">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                Journey Date
              </label>
              <div className="relative mt-1">
                <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-300" />
                <input
                  type="date"
                  value={journeyDate}
                  onChange={(e) => setJourneyDate(e.target.value)}
                  className="h-11 w-full rounded-lg border border-slate-600 bg-[#163A5C] pl-9 pr-3 text-sm font-medium text-white tabular-nums focus:border-teal-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex gap-2 lg:col-span-3">
              <button
                type="submit"
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-teal-500 whitespace-nowrap"
              >
                <Search className="h-4 w-4" />
                <span>Update Search</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAllSchedules((prev) => !prev)}
                className={`h-11 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  showAllSchedules
                    ? 'border-teal-400 bg-teal-600/20 text-teal-200'
                    : 'border-slate-500 text-slate-200 hover:bg-white/10'
                }`}
              >
                {showAllSchedules ? 'Exact Match' : 'All Routes'}
              </button>
            </div>
          </form>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Summary & Sort Header */}
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-xl font-bold text-[#0F2942] sm:text-2xl">
              {showAllSchedules
                ? 'All Scheduled Intercity Buses'
                : `${fromCity} to ${toCity} · ${formatDisplayDate(journeyDate)}`}
            </h1>
            <p className="mt-1 text-sm text-slate-600 tabular-nums">
              {filteredResults.length} bus schedule{filteredResults.length === 1 ? '' : 's'} found
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>Filters</span>
            </button>

            <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
              <span>Sort by:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 focus:border-[#0F2942] focus:outline-none"
              >
                <option value="departure">Earliest Departure</option>
                <option value="fare-asc">Fare: Low to High</option>
                <option value="fare-desc">Fare: High to Low</option>
                <option value="rating">Highest Rated</option>
                <option value="seats">Most Seats Available</option>
              </select>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:col-span-3 lg:block">
            <div className="sticky top-24 rounded-xl border border-slate-200 bg-white p-5">
              {filterSidebarContent}
            </div>
          </aside>

          {/* Mobile Filters Drawer */}
          {mobileFiltersOpen && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 lg:hidden">
              {filterSidebarContent}
            </div>
          )}

          {/* Results List */}
          <div className="space-y-4 lg:col-span-9">
            {filteredResults.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
                <p className="font-display text-lg font-bold text-[#0F2942]">
                  No buses match this route, date, or filter selection
                </p>
                <p className="mt-2 text-sm text-slate-600">
                  Try clearing active filters, checking 25 Dec 2026 (Kolkata → Durgapur), or viewing all scheduled departures across the network.
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Reset Filters
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAllSchedules(true)}
                    className="rounded-lg bg-[#0F2942] px-4 py-2 text-sm font-semibold text-white hover:bg-[#163A5C]"
                  >
                    Show All Schedules
                  </button>
                </div>
              </div>
            ) : (
              filteredResults.map(({ schedule, bus, route, availableSeats, duration }) => {
                const isSoldOut = availableSeats === 0;
                const activeWaitCount =
                  schedule.waitingCount ??
                  waitingList.filter(
                    (w) => w.scheduleId === schedule.id && w.status === 'Waiting'
                  ).length;

                return (
                  <article
                    key={schedule.id}
                    className="rounded-xl border border-slate-200 bg-white p-5 transition-shadow duration-150 hover:shadow-md sm:p-6"
                  >
                    <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
                      {/* Bus Identity & Route */}
                      <div className="flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-medium text-slate-700">{bus.busType}</span>
                          <span aria-hidden="true">·</span>
                          <span>{bus.operator}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-800 tabular-nums">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                            {bus.rating.toFixed(1)}
                          </span>
                        </div>

                        <h2 className="mt-1.5 font-display text-xl font-bold text-[#0F2942]">
                          {bus.name}
                        </h2>

                        {/* Timeline Row */}
                        <div className="mt-4 flex flex-wrap items-center gap-6">
                          <div>
                            <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                              {schedule.departureTime}
                            </p>
                            <p className="text-xs font-medium text-slate-600">{route.source}</p>
                          </div>

                          <div className="flex flex-col items-center">
                            <span className="flex items-center gap-1 text-xs text-slate-500 tabular-nums">
                              <Clock className="h-3 w-3" />
                              {duration}
                            </span>
                            <div className="mt-1 flex items-center gap-1 text-slate-300">
                              <span className="h-px w-14 bg-slate-300" />
                              <ArrowRight className="h-3.5 w-3.5 text-teal-600" />
                            </div>
                            <span className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                              {formatDisplayDate(schedule.journeyDate)}
                            </span>
                          </div>

                          <div>
                            <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                              {schedule.arrivalTime}
                            </p>
                            <p className="text-xs font-medium text-slate-600">
                              {route.destination}
                            </p>
                          </div>
                        </div>

                        <p className="mt-3 text-xs text-slate-500">
                          Stops: {route.stops.join(' → ')}
                        </p>
                        <p className="mt-1.5 text-xs text-slate-500">
                          Amenities: {bus.amenities.join(' · ')}
                        </p>
                      </div>

                      {/* Pricing & Action */}
                      <div className="flex flex-row items-center justify-between gap-4 border-t border-slate-100 pt-4 md:w-52 md:flex-col md:items-end md:border-l md:border-t-0 md:pl-6 md:pt-0">
                        <div className="md:text-right">
                          <p className="text-xs text-slate-500">Per seat fare</p>
                          <p className="font-mono text-2xl font-bold text-[#0F2942] tabular-nums">
                            {formatINR(schedule.fare)}
                          </p>
                          <p
                            className={`mt-1 flex items-center gap-1 text-xs font-semibold tabular-nums md:justify-end ${
                              isSoldOut ? 'text-amber-700' : 'text-emerald-700'
                            }`}
                          >
                            <Users className="h-3.5 w-3.5" />
                            {isSoldOut
                              ? `All ${bus.totalSeats} seats booked (${activeWaitCount} WL)`
                              : `${availableSeats} of ${bus.totalSeats} seats left`}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => navigate(`/seats/${schedule.id}`)}
                          className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 ${
                            isSoldOut
                              ? 'bg-amber-600 hover:bg-amber-700'
                              : 'bg-teal-600 hover:bg-teal-700'
                          }`}
                        >
                          <span>{isSoldOut ? 'Join Waiting List' : 'View Seats'}</span>
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
