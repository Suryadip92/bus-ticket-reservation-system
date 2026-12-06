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
import { Bus, IndianRupee, Ticket, Users, XCircle, Armchair } from 'lucide-react';
import { api, AdminReportData, AdminStatsData } from '../../api/client';
import { useBusGo } from '../../context/BusGoContext';
import { formatINR } from '../../utils/formatters';
import { StatusLabel } from '../../components/StatusLabel';

export const AdminOverviewPage: React.FC = () => {
  const {
    buses,
    routes,
    schedules,
    bookings,
    getAvailableSeatsCount,
    getScheduleDetails,
  } = useBusGo();

  const [stats, setStats] = useState<AdminStatsData | null>(null);
  const [report, setReport] = useState<AdminReportData | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get<AdminStatsData>('/admin/stats'),
      api.get<AdminReportData>('/admin/reports'),
    ])
      .then(([statsData, reportData]) => {
        if (!active) return;
        setStats(statsData);
        setReport(reportData);
      })
      .catch(() => {
        // Fallback values from BusGoContext remain rendered if the report call fails.
      });
    return () => {
      active = false;
    };
  }, [bookings.length, schedules.length]);

  const metrics = useMemo(() => {
    if (stats) {
      return {
        totalBuses: stats.buses,
        totalBookings: stats.bookings,
        totalPassengers: stats.passengers,
        totalRevenue: stats.grossRevenue,
        cancelledTickets: stats.cancelledBookings,
        availableSeats: Math.max(0, stats.offeredSeats - stats.soldSeats),
      };
    }

    const confirmedBookings = bookings.filter((b) => b.status === 'Confirmed');
    const cancelledBookings = bookings.filter((b) => b.status === 'Cancelled');
    const totalPassengers = bookings
      .filter((b) => b.status !== 'Cancelled')
      .reduce((sum, b) => sum + b.passengers.length, 0);

    const grossConfirmedRevenue = confirmedBookings.reduce(
      (sum, b) => sum + b.totalFare,
      0
    );
    const totalAvailableSeats = schedules
      .filter((s) => s.status === 'Scheduled')
      .reduce((sum, s) => sum + getAvailableSeatsCount(s.id), 0);

    return {
      totalBuses: buses.length,
      totalBookings: bookings.length,
      totalPassengers,
      totalRevenue: grossConfirmedRevenue,
      cancelledTickets: cancelledBookings.length,
      availableSeats: totalAvailableSeats,
    };
  }, [stats, buses.length, bookings, schedules, getAvailableSeatsCount]);

  // Live database trend series grouped by journey date (from GET /api/admin/reports).
  const trendChartData = useMemo(() => {
    if (report && report.daily.length > 0) {
      return report.daily.map((d) => ({
        label: d.date.slice(5),
        bookings: d.bookings,
        cancellations: d.cancellations,
        revenue: d.revenue,
      }));
    }
    return [];
  }, [report]);

  const routeOccupancyData = useMemo(() => {
    if (report && report.routeOccupancy.length > 0) {
      return report.routeOccupancy.slice(0, 7).map((r) => ({
        route: r.shortLabel,
        fullRoute: r.corridor,
        occupancy: r.occupancyPct,
      }));
    }

    return routes.slice(0, 7).map((route) => {
      const routeSchedules = schedules.filter((s) => s.routeId === route.id);
      let capacity = 0;
      let booked = 0;
      for (const s of routeSchedules) {
        const bus = buses.find((b) => b.id === s.busId);
        if (!bus) continue;
        capacity += bus.totalSeats;
        const avail = getAvailableSeatsCount(s.id);
        booked += bus.totalSeats - avail;
      }
      const occupancyPct = capacity > 0 ? Math.round((booked / capacity) * 100) : 0;
      return {
        route: `${route.source.slice(0, 3)}–${route.destination.slice(0, 3)}`,
        fullRoute: `${route.source} → ${route.destination}`,
        occupancy: occupancyPct,
      };
    });
  }, [report, routes, schedules, buses, getAvailableSeatsCount]);

  const statCards = [
    { label: 'Total Buses', value: metrics.totalBuses, icon: Bus },
    { label: 'Total Bookings', value: metrics.totalBookings, icon: Ticket },
    { label: 'Total Passengers', value: metrics.totalPassengers, icon: Users },
    {
      label: 'Total Revenue',
      value: formatINR(metrics.totalRevenue),
      icon: IndianRupee,
    },
    {
      label: 'Cancelled Tickets',
      value: metrics.cancelledTickets,
      icon: XCircle,
    },
    {
      label: 'Available Seats',
      value: metrics.availableSeats,
      icon: Armchair,
    },
  ];

  const recentBookings = [...bookings]
    .sort(
      (a, b) =>
        new Date(b.bookingDate).getTime() - new Date(a.bookingDate).getTime()
    )
    .slice(0, 5);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0F2942]">
          Operations Overview
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Live fleet capacity, booking volume, cancellation metrics, and corridor revenue read from the MySQL database.
        </p>
        <p className="mt-2 text-xs text-slate-500">
          KPIs and trend charts are queried in SQL via{' '}
          <code className="rounded bg-slate-100 px-1 py-0.5">GET /api/admin/stats</code> and{' '}
          <code className="rounded bg-slate-100 px-1 py-0.5">GET /api/admin/reports</code>.
        </p>
      </div>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-slate-200 bg-white p-5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">
                  {card.label}
                </span>
                <Icon className="h-4 w-4 text-teal-600" />
              </div>
              <p className="mt-3 font-mono text-2xl font-bold text-[#0F2942] tabular-nums">
                {card.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* 4 Recharts Dashboard Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Daily Journey Revenue */}
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-bold text-[#0F2942]">
            Journey-Date Revenue (INR)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Confirmed ticket revenue grouped by journey date from MySQL
          </p>
          <div className="mt-5 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip
                  formatter={(value) => [formatINR(Number(value ?? 0)), 'Revenue']}
                />
                <Bar dataKey="revenue" fill="#0F2942" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Booking Trends */}
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-bold text-[#0F2942]">
            Booking Volume by Journey Date
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Live reservation count across scheduled departure dates
          </p>
          <div className="mt-5 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="bookings"
                  stroke="#0D9488"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#0D9488' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Cancellation Trends */}
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-bold text-[#0F2942]">
            Cancellations by Journey Date
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Cancelled bookings recorded across departure dates
          </p>
          <div className="mt-5 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="cancellations"
                  stroke="#DC2626"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#DC2626' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Route-wise Occupancy */}
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-bold text-[#0F2942]">
            Route-wise Occupancy (%)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Real-time seat utilization calculated from active schedules
          </p>
          <div className="mt-5 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={routeOccupancyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="route" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip
                  formatter={(value) => [`${Number(value ?? 0)}%`, 'Occupancy']}
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.fullRoute || ''
                  }
                />
                <Bar dataKey="occupancy" fill="#0D9488" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Bookings Quick Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-display text-base font-bold text-[#0F2942]">
          Recent Reservation Activity
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-2.5 pr-4 font-semibold">PNR</th>
                <th className="py-2.5 pr-4 font-semibold">Passenger</th>
                <th className="py-2.5 pr-4 font-semibold">Route</th>
                <th className="py-2.5 pr-4 font-semibold">Seats</th>
                <th className="py-2.5 pr-4 font-semibold text-right">Fare</th>
                <th className="py-2.5 pl-4 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentBookings.map((b) => {
                const { route } = getScheduleDetails(b.scheduleId);
                return (
                  <tr key={b.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-4 font-mono text-xs font-semibold text-[#0F2942]">
                      {b.pnr}
                    </td>
                    <td className="py-3 pr-4 font-medium text-slate-900">
                      {b.passengers[0]?.fullName}
                    </td>
                    <td className="py-3 pr-4 text-slate-600">
                      {route ? `${route.source} → ${route.destination}` : '-'}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-slate-700">
                      {b.seatNumbers.join(', ')}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatINR(b.totalFare)}
                    </td>
                    <td className="py-3 pl-4">
                      <StatusLabel status={b.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
