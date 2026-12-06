import React, { useState } from 'react';
import { Edit2, Plus, Trash2, X } from 'lucide-react';
import { useBusGo } from '../../context/BusGoContext';
import { Route } from '../../types/busgo';

export const AdminRoutesPage: React.FC = () => {
  const { routes, addRoute, updateRoute, deleteRoute } = useBusGo();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRoute, setEditingRoute] = useState<Route | null>(null);

  const [source, setSource] = useState('');
  const [destination, setDestination] = useState('');
  const [stopsInput, setStopsInput] = useState('');
  const [distanceKm, setDistanceKm] = useState('170');
  const [duration, setDuration] = useState('3h 00m');

  const openAdd = () => {
    setEditingRoute(null);
    setSource('');
    setDestination('');
    setStopsInput('Kolkata, Bardhaman, Durgapur, Asansol');
    setDistanceKm('215');
    setDuration('4h 00m');
    setModalOpen(true);
  };

  const openEdit = (route: Route) => {
    setEditingRoute(route);
    setSource(route.source);
    setDestination(route.destination);
    setStopsInput(route.stops.join(', '));
    setDistanceKm(String(route.distanceKm));
    setDuration(route.estimatedDuration);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!source.trim() || !destination.trim()) return;

    const parsedStops = stopsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parsedStops.length === 0) {
      parsedStops.push(source.trim(), destination.trim());
    }

    if (editingRoute) {
      await updateRoute({
        ...editingRoute,
        source: source.trim(),
        destination: destination.trim(),
        stops: parsedStops,
        distanceKm: Number(distanceKm) || 150,
        estimatedDuration: duration.trim() || '3h 00m',
      });
    } else {
      await addRoute({
        source: source.trim(),
        destination: destination.trim(),
        stops: parsedStops,
        distanceKm: Number(distanceKm) || 150,
        estimatedDuration: duration.trim() || '3h 00m',
      });
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F2942]">
            Manage Routes
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Configure source/destination stations, intermediate stops, and corridor distances.
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-teal-600 px-4 text-sm font-semibold text-white hover:bg-teal-700 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>Add Route</span>
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Route ID</th>
                <th className="px-4 py-3 font-semibold">Corridor</th>
                <th className="px-4 py-3 font-semibold">Intermediate Stops</th>
                <th className="px-4 py-3 font-semibold text-right">Distance</th>
                <th className="px-4 py-3 font-semibold">Est. Duration</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {routes.map((route) => (
                <tr key={route.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3.5 font-mono text-xs font-semibold text-slate-500">
                    {route.id}
                  </td>
                  <td className="px-4 py-3.5 font-semibold text-[#0F2942] whitespace-nowrap">
                    {route.source} → {route.destination}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-600">
                    {route.stops.join(' → ')}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                    {route.distanceKm} km
                  </td>
                  <td className="px-4 py-3.5 text-slate-700 tabular-nums">
                    {route.estimatedDuration}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(route)}
                        aria-label={`Edit route ${route.id}`}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteRoute(route.id)}
                        aria-label={`Delete route ${route.id}`}
                        className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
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
                {editingRoute ? 'Edit Route' : 'Add New Route'}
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
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Source Station *
                  </label>
                  <input
                    type="text"
                    required
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                    placeholder="Kolkata"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Destination Station *
                  </label>
                  <input
                    type="text"
                    required
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    placeholder="Asansol"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Intermediate Stops (comma separated)
                </label>
                <input
                  type="text"
                  value={stopsInput}
                  onChange={(e) => setStopsInput(e.target.value)}
                  placeholder="Kolkata, Bardhaman, Durgapur, Asansol"
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Distance (km)
                  </label>
                  <input
                    type="number"
                    required
                    value={distanceKm}
                    onChange={(e) => setDistanceKm(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Duration
                  </label>
                  <input
                    type="text"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    placeholder="4h 00m"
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
                  {editingRoute ? 'Save Changes' : 'Create Route'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
