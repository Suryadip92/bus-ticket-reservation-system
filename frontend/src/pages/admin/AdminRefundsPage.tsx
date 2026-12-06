import React, { useState } from 'react';
import { Calculator, Info } from 'lucide-react';
import { useBusGo } from '../../context/BusGoContext';
import { formatDateTime, formatINR } from '../../utils/formatters';
import { StatusLabel } from '../../components/StatusLabel';

export const AdminRefundsPage: React.FC = () => {
  const { refunds } = useBusGo();

  const [simFare, setSimFare] = useState('900');
  const [simHours, setSimHours] = useState('18');

  const computeSimRefund = () => {
    const fare = Number(simFare) || 0;
    const hrs = Number(simHours) || 0;
    let pct = 0;
    if (hrs > 24) pct = 90;
    else if (hrs >= 12) pct = 75;
    else if (hrs >= 4) pct = 50;
    return { pct, amount: Math.round((fare * pct) / 100) };
  };

  const simResult = computeSimRefund();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0F2942]">
          Manage Refunds
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Automated cancellation refund records computed using the BusGo Demo Refund Policy.
        </p>
      </div>

      {/* Policy Explanation + Interactive Calculator */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-center gap-2 text-[#0F2942]">
            <Info className="h-4 w-4 text-teal-600" />
            <h2 className="font-display text-base font-bold">
              Demo Refund Policy Tiers
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Notice: These rules represent a frontend-simulated demo refund policy for reservation testing.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <p className="font-mono text-sm font-bold text-emerald-700">90% Refund</p>
              <p className="mt-0.5 text-xs text-slate-600">
                More than 24 hours before departure
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <p className="font-mono text-sm font-bold text-teal-700">75% Refund</p>
              <p className="mt-0.5 text-xs text-slate-600">
                12–24 hours before departure
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <p className="font-mono text-sm font-bold text-amber-700">50% Refund</p>
              <p className="mt-0.5 text-xs text-slate-600">
                4–12 hours before departure
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <p className="font-mono text-sm font-bold text-red-700">0% Refund</p>
              <p className="mt-0.5 text-xs text-slate-600">
                Less than 4 hours before departure
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div className="flex items-center gap-2 text-[#0F2942]">
            <Calculator className="h-4 w-4 text-teal-600" />
            <h2 className="font-display text-base font-bold">
              Refund Policy Calculator
            </h2>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Original Fare (₹)
              </label>
              <input
                type="number"
                min={0}
                value={simFare}
                onChange={(e) => setSimFare(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">
                Hours Before Departure
              </label>
              <input
                type="number"
                min={0}
                value={simHours}
                onChange={(e) => setSimHours(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between rounded-lg bg-slate-50 p-4">
            <div>
              <p className="text-xs text-slate-500">Applicable Tier</p>
              <p className="font-mono text-sm font-bold text-[#0F2942]">
                {simResult.pct}% Refund
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">Refund Amount</p>
              <p className="font-mono text-xl font-bold text-teal-700 tabular-nums">
                {formatINR(simResult.amount)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Refund Records Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Refund ID</th>
                <th className="px-4 py-3 font-semibold">PNR</th>
                <th className="px-4 py-3 font-semibold">Passenger</th>
                <th className="px-4 py-3 font-semibold text-right">Original Fare</th>
                <th className="px-4 py-3 font-semibold">Cancellation Time</th>
                <th className="px-4 py-3 font-semibold text-right">Tier</th>
                <th className="px-4 py-3 font-semibold text-right">Refund Amount</th>
                <th className="px-4 py-3 font-semibold">Refund Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {refunds.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">
                    {r.id}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs font-bold text-[#0F2942]">
                    {r.pnr}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {r.passengerName}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                    {formatINR(r.originalFare)}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                    {formatDateTime(r.cancelledAt)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                    {r.refundPercentage}%
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold text-teal-700 tabular-nums">
                    {formatINR(r.refundAmount)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusLabel status={r.status} />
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
