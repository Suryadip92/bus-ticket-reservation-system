import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowRight,
  Calendar,
  MapPin,
  Search,
  Star,
} from 'lucide-react';
import { CITIES } from '../data/referenceData';
import { useBusGo } from '../context/BusGoContext';
import { formatINR } from '../utils/formatters';
import { ImageWithFallback } from '../components/ImageWithFallback';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { routes, buses, schedules, getAvailableSeatsCount } = useBusGo();

  const [fromCity, setFromCity] = useState('Kolkata');
  const [toCity, setToCity] = useState('Durgapur');
  const [journeyDate, setJourneyDate] = useState('2026-12-25');

  const handleSwap = () => {
    setFromCity(toCity);
    setToCity(fromCity);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams({
      from: fromCity,
      to: toCity,
      date: journeyDate,
    });
    navigate(`/search?${params.toString()}`);
  };

  const popularRoutes = routes.slice(0, 6).map((route) => {
    const matchingSchedules = schedules.filter((s) => s.routeId === route.id);
    const minFare =
      matchingSchedules.length > 0
        ? Math.min(...matchingSchedules.map((s) => s.fare))
        : 450;
    const nextDate = matchingSchedules[0]?.journeyDate || '2026-12-25';
    return { route, minFare, nextDate, count: matchingSchedules.length };
  });

  const featuredBuses = buses.slice(0, 3).map((bus) => {
    const firstSchedule = schedules.find((s) => s.busId === bus.id);
    const available = firstSchedule ? getAvailableSeatsCount(firstSchedule.id) : bus.totalSeats;
    return { bus, firstSchedule, available };
  });

  const totalFleetSeats = buses.reduce((sum, b) => sum + b.totalSeats, 0);

  return (
    <div className="bg-white">
      {/* Hero Section */}
      <section className="relative border-b border-slate-200 bg-[#0F2942] text-white">
        <div className="absolute inset-0 overflow-hidden">
          <ImageWithFallback
            src="/src/assets/images/hero_highway_coach_1795413461890.jpg"
            alt="BusGo luxury intercity express coach cruising on highway"
            className="h-full w-full object-cover opacity-35"
            fallbackTitle="BusGo Intercity Fleet"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0A1D30]/95 via-[#0F2942]/85 to-[#0F2942]/60" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold tracking-wide text-teal-300">
              Eastern & Northern India Intercity Network
            </p>
            <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl text-balance">
              Reserve intercity bus seats with live layout control and instant PNR.
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
              Compare verified AC Sleeper and Seater operators, pick your exact window or ladies-designated seat, and manage cancellations or waiting lists in real time.
            </p>
          </div>

          {/* Interactive Search Form Card */}
          <form
            onSubmit={handleSearch}
            className="mt-10 rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xl sm:p-6"
          >
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-4">
                <label
                  htmlFor="hero-from"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
                >
                  From Station
                </label>
                <div className="relative mt-1.5">
                  <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-teal-600" />
                  <select
                    id="hero-from"
                    value={fromCity}
                    onChange={(e) => setFromCity(e.target.value)}
                    className="h-12 w-full rounded-xl border border-slate-300 bg-slate-50 pl-10 pr-4 text-sm font-medium text-slate-900 focus:border-[#0F2942] focus:bg-white focus:outline-none"
                  >
                    {CITIES.map((city) => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-center lg:col-span-1">
                <button
                  type="button"
                  onClick={handleSwap}
                  aria-label="Swap departure and destination cities"
                  className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:border-teal-600 hover:bg-teal-50 hover:text-teal-700"
                >
                  <ArrowLeftRight className="h-4 w-4" />
                </button>
              </div>

              <div className="lg:col-span-4">
                <label
                  htmlFor="hero-to"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
                >
                  To Station
                </label>
                <div className="relative mt-1.5">
                  <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0F2942]" />
                  <select
                    id="hero-to"
                    value={toCity}
                    onChange={(e) => setToCity(e.target.value)}
                    className="h-12 w-full rounded-xl border border-slate-300 bg-slate-50 pl-10 pr-4 text-sm font-medium text-slate-900 focus:border-[#0F2942] focus:bg-white focus:outline-none"
                  >
                    {CITIES.map((city) => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="lg:col-span-3">
                <label
                  htmlFor="hero-date"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
                >
                  Journey Date
                </label>
                <div className="relative mt-1.5">
                  <Calendar className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    id="hero-date"
                    type="date"
                    value={journeyDate}
                    onChange={(e) => setJourneyDate(e.target.value)}
                    required
                    className="h-12 w-full rounded-xl border border-slate-300 bg-slate-50 pl-10 pr-3 text-sm font-medium text-slate-900 tabular-nums focus:border-[#0F2942] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-col items-start justify-between gap-4 border-t border-slate-100 pt-4 sm:flex-row sm:items-center">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                <span>Quick test route:</span>
                <button
                  type="button"
                  onClick={() => {
                    setFromCity('Kolkata');
                    setToCity('Durgapur');
                    setJourneyDate('2026-12-25');
                  }}
                  className="font-medium text-teal-700 hover:underline"
                >
                  Kolkata → Durgapur (25 Dec 2026)
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    setFromCity('Kolkata');
                    setToCity('Siliguri');
                    setJourneyDate('2026-12-25');
                  }}
                  className="font-medium text-teal-700 hover:underline"
                >
                  Kolkata → Siliguri (25 Dec 2026)
                </button>
              </div>

              <button
                type="submit"
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-teal-700 sm:w-auto whitespace-nowrap shrink-0"
              >
                <Search className="h-4 w-4" />
                <span>Search Buses</span>
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Proof Metrics Strip */}
      <section className="border-b border-slate-200 bg-slate-50">
        <div className="mx-auto grid max-w-7xl grid-cols-2 divide-y divide-slate-200 sm:grid-cols-4 sm:divide-x sm:divide-y-0 px-4 sm:px-6 lg:px-8">
          <div className="py-6 sm:pr-6">
            <p className="font-display text-2xl font-bold text-[#0F2942] tabular-nums">
              {routes.length} Routes
            </p>
            <p className="mt-1 text-xs text-slate-600">Major intercity corridors</p>
          </div>
          <div className="py-6 sm:px-6">
            <p className="font-display text-2xl font-bold text-[#0F2942] tabular-nums">
              {buses.length} Coaches · {totalFleetSeats} Seats
            </p>
            <p className="mt-1 text-xs text-slate-600">AC Sleeper & Executive Seater</p>
          </div>
          <div className="py-6 sm:px-6">
            <p className="font-display text-2xl font-bold text-[#0F2942] tabular-nums">
              {schedules.length} Active Schedules
            </p>
            <p className="mt-1 text-xs text-slate-600">Guaranteed unique seat locking</p>
          </div>
          <div className="py-6 sm:pl-6">
            <p className="font-display text-2xl font-bold text-teal-700 tabular-nums">
              Up to 90% Refund
            </p>
            <p className="mt-1 text-xs text-slate-600">Auto-confirmed waiting list queue</p>
          </div>
        </div>
      </section>

      {/* Popular Routes Section */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Popular Intercity Routes
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Select a corridor to inspect departures, intermediate stops, and real-time seat layouts.
            </p>
          </div>
          <Link
            to="/search?showAll=1"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap"
          >
            <span>Browse all schedules</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {popularRoutes.map(({ route, minFare, nextDate, count }) => (
            <Link
              key={route.id}
              to={`/search?from=${encodeURIComponent(route.source)}&to=${encodeURIComponent(
                route.destination
              )}&date=${nextDate}`}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 transition-all duration-150 hover:border-teal-600 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>
                    {route.distanceKm} km · {route.estimatedDuration}
                  </span>
                  <span className="tabular-nums">{count} departures</span>
                </div>
                <h3 className="mt-3 font-display text-lg font-bold text-[#0F2942] group-hover:text-teal-700">
                  {route.source} → {route.destination}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-500">
                  Via {route.stops.slice(1, -1).join(' · ') || 'Express Highway'}
                </p>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
                <div>
                  <span className="text-xs text-slate-500">Starting from</span>
                  <p className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                    {formatINR(minFare)}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-teal-700 group-hover:translate-x-0.5 transition-transform">
                  <span>View buses</span>
                  <ArrowRight className="h-4 w-4" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Buses Section */}
      <section className="border-y border-slate-200 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Featured Fleet Operators
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              High-frequency coaches serving the Kolkata–Durgapur and Eastern India corridors.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {featuredBuses.map(({ bus, firstSchedule, available }) => (
              <div
                key={bus.id}
                className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                  <ImageWithFallback
                    src={bus.image}
                    alt={`${bus.name} - ${bus.busType}`}
                    className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                    fallbackTitle={bus.name}
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>{bus.busType} · {bus.totalSeats} Seats</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-800 tabular-nums">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {bus.rating.toFixed(1)}
                      </span>
                    </div>
                    <h3 className="mt-2 font-display text-lg font-bold text-[#0F2942]">
                      {bus.name}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600">{bus.operator}</p>
                    <p className="mt-3 text-xs text-slate-500">
                      {bus.amenities.slice(0, 4).join(' · ')}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                    <span className="text-xs font-medium text-slate-600 tabular-nums">
                      {firstSchedule ? `${available} seats open` : `${bus.totalSeats} capacity`}
                    </span>
                    <Link
                      to={
                        firstSchedule
                          ? `/seats/${firstSchedule.id}`
                          : '/search?from=Kolkata&to=Durgapur&date=2026-12-25'
                      }
                      className="text-sm font-semibold text-teal-700 hover:text-teal-800 hover:underline"
                    >
                      Select Seats →
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why Choose BusGo Section */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Why Choose BusGo
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Engineered with strict reservation integrity so seats, fares, refunds, and waiting lists stay synchronized across every booking.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
          <div className="border-t border-slate-200 pt-5">
            <span className="font-mono text-xs font-semibold text-teal-700">01.</span>
            <h3 className="mt-2 font-display text-base font-bold text-[#0F2942]">
              Top-View Seat Matrix
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Inspect driver cabin, front boarding door, window positions, and ladies-designated seats before locking up to 6 seats per PNR.
            </p>
          </div>

          <div className="border-t border-slate-200 pt-5">
            <span className="font-mono text-xs font-semibold text-teal-700">02.</span>
            <h3 className="mt-2 font-display text-base font-bold text-[#0F2942]">
              Schedule-Level Seat Locks
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Every seat number is validated per schedule in real time, preventing double bookings while supporting identical seat codes across coaches.
            </p>
          </div>

          <div className="border-t border-slate-200 pt-5">
            <span className="font-mono text-xs font-semibold text-teal-700">03.</span>
            <h3 className="mt-2 font-display text-base font-bold text-[#0F2942]">
              Smart Waiting List Queue
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              When a coach reaches 100% occupancy, travelers join the ordered waiting list and receive automatic seat confirmation upon cancellation.
            </p>
          </div>

          <div className="border-t border-slate-200 pt-5">
            <span className="font-mono text-xs font-semibold text-teal-700">04.</span>
            <h3 className="mt-2 font-display text-base font-bold text-[#0F2942]">
              Tiered Refund Transparency
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Cancel anytime from My Bookings with instant refund calculation (90%, 75%, 50%, or 0% demo policy) based on hours prior to departure.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
