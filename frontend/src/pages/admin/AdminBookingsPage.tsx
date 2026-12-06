import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  Search,
  XCircle,
} from 'lucide-react';
import { useBusGo } from '../../context/BusGoContext';
import { formatDisplayDate, formatINR } from '../../utils/formatters';
import { StatusLabel } from '../../components/StatusLabel';

const PAGE_SIZE = 8;

export const AdminBookingsPage: React.FC = () => {
  const { bookings, getScheduleDetails, cancelBooking } = useBusGo();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [sortField, setSortField] = useState<'date' | 'fare' | 'pnr'>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const enriched = useMemo(() => {
    return bookings
      .map((b) => {
        const { schedule, bus, route } = getScheduleDetails(b.scheduleId);
        return {
          booking: b,
          busName: bus?.name || '-',
          routeName: route ? `${route.source} → ${route.destination}` : '-',
          journeyDate: schedule?.journeyDate || '',
          passengerName: b.passengers[0]?.fullName || 'Guest',
        };
      })
      .filter((row) => {
        if (statusFilter !== 'All' && row.booking.status !== statusFilter) {
          return false;
        }
        if (search.trim()) {
          const q = search.toLowerCase();
          return (
            row.booking.id.toLowerCase().includes(q) ||
            row.booking.pnr.toLowerCase().includes(q) ||
            row.passengerName.toLowerCase().includes(q) ||
            row.busName.toLowerCase().includes(q) ||
            row.routeName.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortField === 'fare') {
          cmp = a.booking.totalFare - b.booking.totalFare;
        } else if (sortField === 'pnr') {
          cmp = a.booking.pnr.localeCompare(b.booking.pnr);
        } else {
          cmp =
            new Date(a.booking.bookingDate).getTime() -
            new Date(b.booking.bookingDate).getTime();
        }
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [bookings, getScheduleDetails, statusFilter, search, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(enriched.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = enriched.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const toggleSort = (field: 'date' | 'fare' | 'pnr') => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0F2942]">
          Manage Bookings
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Search, filter, sort, and manage all passenger reservations across the BusGo network.
        </p>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-1.5 rounded-lg bg-slate-100 p-1">
          {['All', 'Confirmed', 'Waiting List', 'Cancelled'].map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => {
                setStatusFilter(status);
                setPage(1);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === status
                  ? 'bg-white text-[#0F2942] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search ID, PNR, passenger, bus..."
            className="h-10 w-full rounded-lg border border-slate-300 pl-9 pr-3 text-xs focus:border-[#0F2942] focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Booking ID</th>
                <th className="px-4 py-3 font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort('pnr')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    <span>PNR</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 font-semibold">Passenger</th>
                <th className="px-4 py-3 font-semibold">Bus</th>
                <th className="px-4 py-3 font-semibold">Route</th>
                <th className="px-4 py-3 font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort('date')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    <span>Journey Date</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 font-semibold">Seat</th>
                <th className="px-4 py-3 font-semibold text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('fare')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    <span>Fare</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-sm text-slate-500">
                    No bookings match the selected filters.
                  </td>
                </tr>
              ) : (
                pageRows.map(({ booking, busName, routeName, journeyDate, passengerName }) => (
                  <tr key={booking.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">
                      {booking.id}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-bold text-[#0F2942]">
                      {booking.pnr}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                      {passengerName}
                      {booking.passengers.length > 1 && (
                        <span className="ml-1 text-xs text-slate-400">
                          +{booking.passengers.length - 1}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                      {busName}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {routeName}
                    </td>
                    <td className="px-4 py-3 text-slate-700 tabular-nums whitespace-nowrap">
                      {formatDisplayDate(journeyDate)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-700">
                      {booking.seatNumbers.slice(0, 3).join(', ')}
                      {booking.seatNumbers.length > 3 &&
                        ` +${booking.seatNumbers.length - 3}`}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatINR(booking.totalFare)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusLabel status={booking.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          to={`/confirmation/${booking.pnr}`}
                          aria-label={`View ticket ${booking.pnr}`}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Link>
                        {booking.status !== 'Cancelled' && (
                          <button
                            type="button"
                            onClick={() => cancelBooking(booking.id)}
                            aria-label={`Cancel booking ${booking.pnr}`}
                            title="Cancel booking & process refund"
                            className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
          <span className="tabular-nums">
            Showing {(safePage - 1) * PAGE_SIZE + (pageRows.length > 0 ? 1 : 0)}–
            {(safePage - 1) * PAGE_SIZE + pageRows.length} of {enriched.length} records
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-mono font-semibold tabular-nums">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
