import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useBusGo } from '../../context/BusGoContext';
import { StatusLabel } from '../../components/StatusLabel';

export const AdminPassengersPage: React.FC = () => {
  const { bookings, getScheduleDetails } = useBusGo();
  const [search, setSearch] = useState('');

  const passengerRows = useMemo(() => {
    const list: {
      id: string;
      fullName: string;
      age: number;
      gender: string;
      email: string;
      phone: string;
      seatNumber: string;
      pnr: string;
      routeLabel: string;
      status: string;
    }[] = [];

    for (const b of bookings) {
      const { route } = getScheduleDetails(b.scheduleId);
      const routeLabel = route ? `${route.source} → ${route.destination}` : '-';
      for (const p of b.passengers) {
        list.push({
          id: p.id,
          fullName: p.fullName,
          age: p.age,
          gender: p.gender,
          email: p.email,
          phone: p.phone,
          seatNumber: p.seatNumber,
          pnr: b.pnr,
          routeLabel,
          status: b.status,
        });
      }
    }

    if (!search.trim()) return list;
    const q = search.toLowerCase();
    return list.filter(
      (r) =>
        r.fullName.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        r.pnr.toLowerCase().includes(q)
    );
  }, [bookings, getScheduleDetails, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F2942]">
            Manage Passengers
          </h1>
          <p className="mt-1 text-sm text-slate-600 tabular-nums">
            {passengerRows.length} traveler records linked across active and historical PNRs.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone, email, PNR..."
            className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-xs focus:border-[#0F2942] focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Passenger Name</th>
                <th className="px-4 py-3 font-semibold">Age / Gender</th>
                <th className="px-4 py-3 font-semibold">Contact</th>
                <th className="px-4 py-3 font-semibold">PNR</th>
                <th className="px-4 py-3 font-semibold">Route</th>
                <th className="px-4 py-3 font-semibold">Seat</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {passengerRows.slice(0, 40).map((row) => (
                <tr key={`${row.pnr}-${row.id}`} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-[#0F2942] whitespace-nowrap">
                    {row.fullName}
                  </td>
                  <td className="px-4 py-3 text-slate-600 tabular-nums whitespace-nowrap">
                    {row.age} · {row.gender}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <div>{row.email}</div>
                    <div className="font-mono text-slate-500">{row.phone}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-teal-700">
                    <Link to={`/confirmation/${row.pnr}`} className="hover:underline">
                      {row.pnr}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                    {row.routeLabel}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs font-bold text-[#0F2942]">
                    {row.seatNumber}
                  </td>
                  <td className="px-4 py-3">
                    <StatusLabel status={row.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
