import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, Info } from 'lucide-react';
import { useBusGo } from '../../context/BusGoContext';
import { formatDateTime, formatDisplayDate } from '../../utils/formatters';
import { StatusLabel } from '../../components/StatusLabel';

export const AdminWaitingListPage: React.FC = () => {
  const {
    waitingList,
    getScheduleDetails,
    getAvailableSeatsCount,
    promoteWaitingListEntry,
  } = useBusGo();

  const sortedQueue = [...waitingList].sort((a, b) => {
    if (a.status === 'Waiting' && b.status !== 'Waiting') return -1;
    if (a.status !== 'Waiting' && b.status === 'Waiting') return 1;
    return a.position - b.position;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0F2942]">
          Waiting List Queue
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          FIFO queue for fully booked schedules. Confirming a cancellation automatically assigns the released seat to the first waiting passenger.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50 p-4 text-xs text-teal-900">
        <Info className="h-4 w-4 shrink-0 mt-0.5 text-teal-700" />
        <div>
          <strong>Live Auto-Confirmation Test:</strong> On 25 Dec 2026,{' '}
          <strong>Bengal Cruiser (SCH-04 · Kolkata → Durgapur)</strong> is 100% sold out with Priya Sharma at WL #1. Cancelling PNR{' '}
          <span className="font-mono font-semibold">BG202612250006</span> in Manage Bookings or My Bookings will automatically confirm Priya Sharma and assign the released seat.
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">WL #</th>
                <th className="px-4 py-3 font-semibold">PNR</th>
                <th className="px-4 py-3 font-semibold">Passenger</th>
                <th className="px-4 py-3 font-semibold">Bus & Route</th>
                <th className="px-4 py-3 font-semibold">Journey Date</th>
                <th className="px-4 py-3 font-semibold text-right">Seats Req.</th>
                <th className="px-4 py-3 font-semibold">Assigned Seat</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedQueue.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-sm text-slate-500">
                    No passengers currently in the waiting list queue.
                  </td>
                </tr>
              ) : (
                sortedQueue.map((entry) => {
                  const { schedule, bus, route } = getScheduleDetails(entry.scheduleId);
                  const avail = getAvailableSeatsCount(entry.scheduleId);
                  return (
                    <tr key={entry.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs font-bold text-amber-700">
                        #{entry.position}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-[#0F2942]">
                        <Link
                          to={`/confirmation/${entry.pnr}`}
                          className="hover:underline"
                        >
                          {entry.pnr}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">
                          {entry.passengerName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {entry.passengerPhone} · Joined {formatDateTime(entry.joinedAt)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        <div className="font-medium text-slate-900">{bus?.name}</div>
                        <div className="text-xs text-slate-500">
                          {route ? `${route.source} → ${route.destination}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700 tabular-nums whitespace-nowrap">
                        {schedule ? formatDisplayDate(schedule.journeyDate) : ''}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                        {entry.requestedSeats}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-bold text-teal-700">
                        {entry.assignedSeats ? entry.assignedSeats.join(', ') : 'Pending'}
                      </td>
                      <td className="px-4 py-3">
                        <StatusLabel status={entry.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {entry.status === 'Waiting' ? (
                          <button
                            type="button"
                            onClick={() => promoteWaitingListEntry(entry.id)}
                            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                              avail >= entry.requestedSeats
                                ? 'bg-teal-600 text-white hover:bg-teal-700'
                                : 'border border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
                            }`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Confirm Seat</span>
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                            <Clock className="h-3.5 w-3.5" />
                            <span>Completed</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
