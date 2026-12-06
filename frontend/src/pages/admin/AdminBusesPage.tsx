import React, { useState } from 'react';
import { Edit2, Plus, Trash2, X } from 'lucide-react';
import { useBusGo } from '../../context/BusGoContext';
import { Bus, BusType } from '../../types/busgo';

export const AdminBusesPage: React.FC = () => {
  const { buses, addBus, updateBus, deleteBus } = useBusGo();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBus, setEditingBus] = useState<Bus | null>(null);

  const [name, setName] = useState('');
  const [busNumber, setBusNumber] = useState('');
  const [operator, setOperator] = useState('');
  const [busType, setBusType] = useState<BusType>('AC Sleeper');
  const [totalSeats, setTotalSeats] = useState('40');
  const [rating, setRating] = useState('4.6');

  const openAddModal = () => {
    setEditingBus(null);
    setName('');
    setBusNumber('WB-02-BG-');
    setOperator('');
    setBusType('AC Sleeper');
    setTotalSeats('40');
    setRating('4.6');
    setModalOpen(true);
  };

  const openEditModal = (bus: Bus) => {
    setEditingBus(bus);
    setName(bus.name);
    setBusNumber(bus.busNumber);
    setOperator(bus.operator);
    setBusType(bus.busType);
    setTotalSeats(String(bus.totalSeats));
    setRating(String(bus.rating));
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !operator.trim()) return;

    const isAC = busType.startsWith('AC');
    const seatCategory = busType.includes('Sleeper') ? 'Sleeper' : 'Seater';
    const seatsNum = Math.max(12, Math.min(60, Number(totalSeats) || 40));

    if (editingBus) {
      await updateBus({
        ...editingBus,
        name: name.trim(),
        busNumber: busNumber.trim() || editingBus.busNumber,
        operator: operator.trim(),
        busType,
        isAC,
        seatCategory,
        totalSeats: seatsNum,
        rating: Number(rating) || 4.5,
      });
    } else {
      await addBus({
        name: name.trim(),
        busNumber: busNumber.trim() || `WB-02-BG-${Math.floor(1000 + Math.random() * 9000)}`,
        operator: operator.trim(),
        busType,
        isAC,
        seatCategory,
        totalSeats: seatsNum,
        rating: Number(rating) || 4.5,
        amenities: isAC
          ? ['WiFi', 'Charging Point', 'Water Bottle', 'GPS Tracking']
          : ['Charging Point', 'GPS Tracking'],
        image: '/src/assets/images/coach_royal_express_1795413461697.jpg',
      });
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F2942]">
            Manage Buses
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Add, edit, or retire fleet vehicles. Changes persist in the MySQL database.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-teal-600 px-4 text-sm font-semibold text-white hover:bg-teal-700 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>Add New Bus</span>
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Reg. Number</th>
                <th className="px-4 py-3 font-semibold">Bus Name</th>
                <th className="px-4 py-3 font-semibold">Operator</th>
                <th className="px-4 py-3 font-semibold">Type</th>
                <th className="px-4 py-3 font-semibold text-right">Total Seats</th>
                <th className="px-4 py-3 font-semibold text-right">Rating</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {buses.map((bus) => (
                <tr key={bus.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3.5 font-mono text-xs font-semibold text-slate-600">
                    {bus.busNumber}
                  </td>
                  <td className="px-4 py-3.5 font-semibold text-[#0F2942]">
                    {bus.name}
                  </td>
                  <td className="px-4 py-3.5 text-slate-600">{bus.operator}</td>
                  <td className="px-4 py-3.5 text-slate-700">{bus.busType}</td>
                  <td className="px-4 py-3.5 text-right font-mono font-semibold tabular-nums">
                    {bus.totalSeats}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                    {bus.rating.toFixed(1)}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(bus)}
                        aria-label={`Edit ${bus.name}`}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteBus(bus.id)}
                        aria-label={`Delete ${bus.name}`}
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
                {editingBus ? 'Edit Bus' : 'Add New Bus'}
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
                  Bus Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Royal Express"
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Operator Name *
                </label>
                <input
                  type="text"
                  required
                  value={operator}
                  onChange={(e) => setOperator(e.target.value)}
                  placeholder="e.g., Royal Express Line"
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Bus Type
                  </label>
                  <select
                    value={busType}
                    onChange={(e) => setBusType(e.target.value as BusType)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
                  >
                    <option value="AC Sleeper">AC Sleeper</option>
                    <option value="AC Seater">AC Seater</option>
                    <option value="Non-AC Sleeper">Non-AC Sleeper</option>
                    <option value="Non-AC Seater">Non-AC Seater</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Total Seats
                  </label>
                  <input
                    type="number"
                    min={12}
                    max={60}
                    required
                    value={totalSeats}
                    onChange={(e) => setTotalSeats(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Registration No.
                  </label>
                  <input
                    type="text"
                    value={busNumber}
                    onChange={(e) => setBusNumber(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Rating
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="1"
                    max="5"
                    value={rating}
                    onChange={(e) => setRating(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm tabular-nums"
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
                  {editingBus ? 'Save Changes' : 'Create Bus'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
