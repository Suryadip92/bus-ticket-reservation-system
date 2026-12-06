import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Filter, RotateCcw } from 'lucide-react';
import { api, AdminReportData } from '../../api/client';
import { useBusGo } from '../../context/BusGoContext';
import { formatDisplayDate, formatINR } from '../../utils/formatters';

export const AdminReportsPage: React.FC = () => {
  const {
    buses,
    routes,
    schedules,
    bookings,
    getAvailableSeatsCount,
  } = useBusGo();

  const [selectedRouteId, setSelectedRouteId] = useState<string>('ALL');
  const [startDate, setStartDate] = useState<string>('2026-11-01');
  const [endDate, setEndDate] = useState<string>('2026-12-31');
  const [report, setReport] = useState<AdminReportData | null>(null);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (startDate) params.set('startDate', startDate);
    if (endDate) params.set('endDate', endDate);
    if (selectedRouteId && selectedRouteId !== 'ALL') {
      params.set('routeId', selectedRouteId);
    }

    api
      .get<AdminReportData>(`/admin/reports?${params.toString()}`)
      .then((data) => {
        if (active) setReport(data);
      })
      .catch(() => {
        // Retain fallback computations if the request fails.
      });

    return () => {
      active = false;
    };
  }, [selectedRouteId, startDate, endDate, bookings.length, schedules.length]);

  const filteredSchedules = useMemo(() => {
    return schedules.filter((s) => {
      if (selectedRouteId !== 'ALL' && s.routeId !== selectedRouteId) return false;
      if (startDate && s.journeyDate < startDate) return false;
      if (endDate && s.journeyDate > endDate) return false;
      return true;
    });
  }, [schedules, selectedRouteId, startDate, endDate]);

  // KPI 1: Occupancy Percentage per Route (SQL-derived via GET /api/admin/reports)
  const routeOccupancy = useMemo(() => {
    if (report) return report.routeOccupancy;

    const targetRoutes =
      selectedRouteId === 'ALL'
        ? routes
        : routes.filter((r) => r.id === selectedRouteId);

    return targetRoutes.map((route) => {
      const routeScheds = filteredSchedules.filter((s) => s.routeId === route.id);
      let totalCapacity = 0;
      let bookedSeats = 0;
      for (const sched of routeScheds) {
        const bus = buses.find((b) => b.id === sched.busId);
        if (!bus) continue;
        totalCapacity += bus.totalSeats;
        const avail = getAvailableSeatsCount(sched.id);
        bookedSeats += bus.totalSeats - avail;
      }
      const occupancyPct =
        totalCapacity > 0 ? Math.round((bookedSeats / totalCapacity) * 1000) / 10 : 0;

      return {
        routeId: route.id,
        corridor: `${route.source} → ${route.destination}`,
        shortLabel: `${route.source.slice(0, 3)}–${route.destination.slice(0, 3)}`,
        schedulesCount: routeScheds.length,
        totalCapacity,
        bookedSeats,
        occupancyPct,
      };
    });
  }, [report, routes, selectedRouteId, filteredSchedules, buses, getAvailableSeatsCount]);

  // KPI 2: Cancellation Rate per Route and Month (SQL-derived via GET /api/admin/reports)
  const cancellationByRoute = useMemo(() => {
    if (report) {
      return report.routes.map((r) => ({
        corridor: `${r.source} → ${r.destination}`,
        shortLabel: `${r.source.slice(0, 3)}–${r.destination.slice(0, 3)}`,
        totalBookings: r.bookings,
        cancelledCount: r.cancellations,
        cancellationRate: r.cancellationRate,
      }));
    }

    const targetRoutes =
      selectedRouteId === 'ALL'
        ? routes
        : routes.filter((r) => r.id === selectedRouteId);

    return targetRoutes.map((route) => {
      const schedIds = new Set(
        filteredSchedules.filter((s) => s.routeId === route.id).map((s) => s.id)
      );
      const routeBookings = bookings.filter((b) => schedIds.has(b.scheduleId));
      const cancelled = routeBookings.filter((b) => b.status === 'Cancelled').length;
      const rate =
        routeBookings.length > 0
          ? Math.round((cancelled / routeBookings.length) * 1000) / 10
          : 0;
      return {
        corridor: `${route.source} → ${route.destination}`,
        shortLabel: `${route.source.slice(0, 3)}–${route.destination.slice(0, 3)}`,
        totalBookings: routeBookings.length,
        cancelledCount: cancelled,
        cancellationRate: rate,
      };
    });
  }, [report, routes, selectedRouteId, filteredSchedules, bookings]);

  const cancellationByMonth = useMemo(() => {
    if (report && report.monthly.length > 0) {
      return report.monthly.map((m) => ({
        month: m.month,
        cancellationRate: m.cancellationRate,
      }));
    }
    return [];
  }, [report]);

  // KPI 3: Revenue per Schedule
  const scheduleRevenues = useMemo(() => {
    return filteredSchedules
      .map((s) => {
        const bus = buses.find((b) => b.id === s.busId);
        const route = routes.find((r) => r.id === s.routeId);
        const confirmed = bookings.filter(
          (b) => b.scheduleId === s.id && b.status === 'Confirmed'
        );
        const seatsSold = confirmed.reduce((sum, b) => sum + b.seatNumbers.length, 0);
        const revenue = confirmed.reduce((sum, b) => sum + b.totalFare, 0);
        return {
          scheduleId: s.id,
          busName: bus?.name || s.busId,
          corridor: route ? `${route.source} → ${route.destination}` : s.routeId,
          journeyDate: s.journeyDate,
          departureTime: s.departureTime,
          seatsSold,
          totalSeats: bus?.totalSeats || 40,
          revenue,
        };
      })
      .sort((a, b) => b.revenue - a.revenue);
  }, [filteredSchedules, buses, routes, bookings]);

  // KPI 4: Busiest Stations (SQL-derived via GET /api/admin/reports)
  const busiestStations = useMemo(() => {
    if (report) return report.busiestStations;

    const stationStats: Record<
      string,
      { station: string; departures: number; arrivals: number; passengerVolume: number }
    > = {};

    const ensure = (name: string) => {
      if (!stationStats[name]) {
        stationStats[name] = {
          station: name,
          departures: 0,
          arrivals: 0,
          passengerVolume: 0,
        };
      }
      return stationStats[name];
    };

    for (const sched of filteredSchedules) {
      const route = routes.find((r) => r.id === sched.routeId);
      if (!route) continue;
      ensure(route.source).departures += 1;
      ensure(route.destination).arrivals += 1;

      const paxCount = bookings
        .filter((b) => b.scheduleId === sched.id && b.status !== 'Cancelled')
        .reduce((sum, b) => sum + b.passengers.length, 0);

      ensure(route.source).passengerVolume += paxCount;
      ensure(route.destination).passengerVolume += paxCount;
    }

    return Object.values(stationStats)
      .map((s) => ({
        ...s,
        totalMovements: s.departures + s.arrivals,
      }))
      .sort((a, b) => b.passengerVolume - a.passengerVolume || b.totalMovements - a.totalMovements);
  }, [report, filteredSchedules, routes, bookings]);

  const avgOccupancy = report
    ? report.summary.avgOccupancy
    : routeOccupancy.length > 0
      ? Math.round(
          (routeOccupancy.reduce((s, r) => s + r.occupancyPct, 0) /
            routeOccupancy.length) *
            10
        ) / 10
      : 0;

  const totalScheduleRevenue = report
    ? report.summary.totalScheduleRevenue
    : scheduleRevenues.reduce((s, r) => s + r.revenue, 0);

  const overallCancelRate = useMemo(() => {
    if (report) return report.summary.overallCancelRate;
    const schedIds = new Set(filteredSchedules.map((s) => s.id));
    const scoped = bookings.filter((b) => schedIds.has(b.scheduleId));
    if (scoped.length === 0) return 0;
    const cancelled = scoped.filter((b) => b.status === 'Cancelled').length;
    return Math.round((cancelled / scoped.length) * 1000) / 10;
  }, [report, filteredSchedules, bookings]);

  const resetFilters = () => {
    setSelectedRouteId('ALL');
    setStartDate('2026-11-01');
    setEndDate('2026-12-31');
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0F2942]">
          Operational Reports & KPIs
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Analytics covering route occupancy, cancellation rates, schedule revenue, and busiest transit hubs.
        </p>
        <p className="mt-2 text-xs text-slate-500">
          Live filtered metrics are queried in SQL via{' '}
          <code className="rounded bg-slate-100 px-1 py-0.5">GET /api/admin/reports</code>; the
          canonical SQL definitions live in{' '}
          <code className="rounded bg-slate-100 px-1 py-0.5">backend/database/kpi_reports.sql</code>.
        </p>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-wrap items-end gap-4 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#0F2942] self-center mr-2">
          <Filter className="h-4 w-4 text-teal-600" />
          <span>Report Scope:</span>
        </div>

        <div className="min-w-[200px] flex-1">
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Route Filter
          </label>
          <select
            value={selectedRouteId}
            onChange={(e) => setSelectedRouteId(e.target.value)}
            className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800"
          >
            <option value="ALL">All Routes ({routes.length})</option>
            {routes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.source} → {r.destination}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            From Date
          </label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="mt-1 h-10 rounded-lg border border-slate-300 px-3 text-xs font-medium tabular-nums"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            To Date
          </label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="mt-1 h-10 rounded-lg border border-slate-300 px-3 text-xs font-medium tabular-nums"
          />
        </div>

        <button
          type="button"
          onClick={resetFilters}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset</span>
        </button>
      </div>

      {/* 4 Top KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold text-slate-500">
            Avg. Route Occupancy
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#0F2942] tabular-nums">
            {avgOccupancy}%
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Across {filteredSchedules.length} matching schedules
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold text-slate-500">
            Scoped Cancellation Rate
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-red-700 tabular-nums">
            {overallCancelRate}%
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Cancelled vs total reservations
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold text-slate-500">
            Total Schedule Revenue
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-teal-700 tabular-nums">
            {formatINR(totalScheduleRevenue)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Confirmed seat revenue</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold text-slate-500">Busiest Station</p>
          <p className="mt-2 font-display text-2xl font-bold text-[#0F2942]">
            {busiestStations[0]?.station || 'Kolkata'}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {busiestStations[0]?.passengerVolume || 0} passenger movements
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-bold text-[#0F2942]">
            1. Occupancy Percentage per Route
          </h2>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={routeOccupancy}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="shortLabel" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip
                  formatter={(val) => [`${Number(val ?? 0)}%`, 'Occupancy']}
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.corridor || ''
                  }
                />
                <Bar dataKey="occupancyPct" fill="#0F2942" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-bold text-[#0F2942]">
            2. Monthly Cancellation Rate (%)
          </h2>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={cancellationByMonth}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip formatter={(val) => [`${Number(val ?? 0)}%`, 'Cancel Rate']} />
                <Line
                  type="monotone"
                  dataKey="cancellationRate"
                  stroke="#DC2626"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#DC2626' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Detailed Tables */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* KPI 3: Revenue per Schedule */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="font-display text-base font-bold text-[#0F2942]">
              3. Revenue per Schedule
            </h2>
          </div>
          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Bus & Route</th>
                  <th className="px-4 py-2.5 font-semibold">Date</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Seats Sold</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scheduleRevenues.map((row) => (
                  <tr key={row.scheduleId} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#0F2942]">{row.busName}</div>
                      <div className="text-xs text-slate-500">{row.corridor}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {formatDisplayDate(row.journeyDate)} · {row.departureTime}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                      {row.seatsSold}/{row.totalSeats}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-teal-700 tabular-nums">
                      {formatINR(row.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* KPI 4: Busiest Stations & Route Cancellation */}
        <div className="space-y-6">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-6 py-4">
              <h2 className="font-display text-base font-bold text-[#0F2942]">
                4. Busiest Stations
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Station</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Departures</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Arrivals</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Passengers</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {busiestStations.slice(0, 7).map((st) => (
                    <tr key={st.station} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-semibold text-[#0F2942]">
                        {st.station}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                        {st.departures}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                        {st.arrivals}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold text-teal-700 tabular-nums">
                        {st.passengerVolume}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-6 py-4">
              <h2 className="font-display text-base font-bold text-[#0F2942]">
                Cancellation Rate per Route
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Route</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Total</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Cancelled</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cancellationByRoute.slice(0, 6).map((c) => (
                    <tr key={c.corridor} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-medium text-slate-900">
                        {c.corridor}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                        {c.totalBookings}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                        {c.cancelledCount}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold text-red-700 tabular-nums">
                        {c.cancellationRate}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
