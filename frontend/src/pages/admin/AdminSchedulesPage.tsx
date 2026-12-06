import React, { useState } from 'react';
import { Edit2, Plus, Trash2, X } from 'lucide-react';
import { useBusGo } from '../../context/BusGoContext';
import { Schedule } from '../../types/busgo';
import { formatDisplayDate, formatINR } from '../../utils/formatters';
import { StatusLabel } from '../../components/StatusLabel';

export const AdminSchedulesPage: React.FC = () => {
  const {
    schedules,
    buses,
    routes,
    addSchedule,
    updateSchedule,
    deleteSchedule,
    getAvailableSeatsCount,
  } = useBusGo();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Schedule | null>(null);

  const [busId, setBusId] = useState(buses[0]?.id || '');
  const [routeId, setRouteId] = useState(routes[0]?.id || '');
  const [journeyDate, setJourneyDate] = useState('2026-12-25');
  const [departureTime, setDepartureTime] = useState('09:30 AM');
  const [arrivalTime, setArrivalTime] = useState('12:30 PM');
  const [fare, setFare] = useState('480');

  const openAdd = () => {
    setEditing(null);
    setBusId(buses[0]?.id || '');
    setRouteId(routes[0]?.id || '');
    setJourneyDate('2026-12-25');
    setDepartureTime('09:30 AM');
    setArrivalTime('12:30 PM');
    setFare('480');
    setModalOpen(true);
  };

  const openEdit = (sched: Schedule) => {
    setEditing(sched);
    setBusId(sched.busId);
    setRouteId(sched.routeId);
    setJourneyDate(sched.journeyDate);
    setDepartureTime(sched.departureTime);
    setArrivalTime(sched.arrivalTime);
    setFare(String(sched.fare));
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!busId || !routeId || !journeyDate) return;

    if (editing) {
      await updateSchedule({
        ...editing,
        busId,
        routeId,
        journeyDate,
        departureTime: departureTime.trim(),
        arrivalTime: arrivalTime.trim(),
        fare: Number(fare) || 450,
      });
    } else {
      await addSchedule({
        busId,
        routeId,
        journeyDate,
        departureTime: departureTime.trim(),
        arrivalTime: arrivalTime.trim(),
        fare: Number(fare) || 450,
        status: 'Scheduled',
      });
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F2942]">
            Manage Schedules
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Assign fleet coaches to routes, set departure dates, timings, and ticket fares.
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-teal-600 px-4 text-sm font-semibold text-white hover:bg-teal-700 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>Create Schedule</span>
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">ID</th>
                <th className="px-4 py-3 font-semibold">Bus</th>
                <th className="px-4 py-3 font-semibold">Route</th>
                <th className="px-4 py-3 font-semibold">Journey Date</th>
                <th className="px-4 py-3 font-semibold">Timing</th>
                <th className="px-4 py-3 font-semibold text-right">Fare</th>
                <th className="px-4 py-3 font-semibold text-right">Available</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {schedules.map((s) => {
                const bus = buses.find((b) => b.id === s.busId);
                const route = routes.find((r) => r.id === s.routeId);
                const avail = getAvailableSeatsCount(s.id);
                return (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-500">
                      {s.id}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#0F2942] whitespace-nowrap">
                      {bus?.name || s.busId}
                    </td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                      {route ? `${route.source} → ${route.destination}` : s.routeId}
                    </td>
                    <td className="px-4 py-3 text-slate-700 tabular-nums whitespace-nowrap">
                      {formatDisplayDate(s.journeyDate)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {s.departureTime} – {s.arrivalTime}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                      {formatINR(s.fare)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                      {avail}/{bus?.totalSeats || 0}
                    </td>
                    <td className="px-4 py-3">
                      <StatusLabel status={s.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(s)}
                          aria-label={`Edit schedule ${s.id}`}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteSchedule(s.id)}
                          aria-label={`Delete schedule ${s.id}`}
                          className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="font-display text-lg font-bold text-[#0F2942]">
                {editing ? 'Edit Schedule' : 'Create Bus Schedule'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Select Bus *
                </label>
                <select
                  value={busId}
                  onChange={(e) => setBusId(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  {buses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.busType} · {b.totalSeats} seats)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Select Route *
                </label>
                <select
                  value={routeId}
                  onChange={(e) => setRouteId(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  {routes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.source} → {r.destination} ({r.distanceKm} km)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Journey Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={journeyDate}
                    onChange={(e) => setJourneyDate(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Fare (₹) *
                  </label>
                  <input
                    type="number"
                    min={50}
                    required
                    value={fare}
                    onChange={(e) => setFare(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Departure Time
                  </label>
                  <input
                    type="text"
                    required
                    value={departureTime}
                    onChange={(e) => setDepartureTime(e.target.value)}
                    placeholder="08:00 AM"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Arrival Time
                  </label>
                  <input
                    type="text"
                    required
                    value={arrivalTime}
                    onChange={(e) => setArrivalTime(e.target.value)}
                    placeholder="11:00 AM"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-10 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 rounded-lg bg-teal-600 px-5 text-sm font-semibold text-white hover:bg-teal-700"
                >
                  {editing ? 'Update Schedule' : 'Publish Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
