import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useBusGo } from '../../context/BusGoContext';
import { formatDateTime, formatINR } from '../../utils/formatters';
import { StatusLabel } from '../../components/StatusLabel';

export const AdminPaymentsPage: React.FC = () => {
  const { payments } = useBusGo();
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('All');

  const filtered = useMemo(() => {
    return payments.filter((p) => {
      if (methodFilter !== 'All' && p.method !== methodFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          p.id.toLowerCase().includes(q) ||
          p.pnr.toLowerCase().includes(q) ||
          p.transactionRef.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [payments, methodFilter, search]);

  const totalSettled = payments
    .filter((p) => p.status === 'Success')
    .reduce((sum, p) => sum + p.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F2942]">
            Manage Payments
          </h1>
          <p className="mt-1 text-sm text-slate-600 tabular-nums">
            Net settled volume: <strong className="font-mono text-[#0F2942]">{formatINR(totalSettled)}</strong> across {payments.length} transactions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800"
          >
            <option value="All">All Methods</option>
            <option value="UPI">UPI</option>
            <option value="Debit Card">Debit Card</option>
            <option value="Credit Card">Credit Card</option>
            <option value="Net Banking">Net Banking</option>
          </select>

          <div className="relative w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search PNR or TXN ref..."
              className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-xs"
            />
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Payment ID</th>
                <th className="px-4 py-3 font-semibold">PNR</th>
                <th className="px-4 py-3 font-semibold">Transaction Ref</th>
                <th className="px-4 py-3 font-semibold">Method</th>
                <th className="px-4 py-3 font-semibold">Timestamp</th>
                <th className="px-4 py-3 font-semibold text-right">Amount</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">
                    {p.id}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs font-bold text-[#0F2942]">
                    {p.pnr}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">
                    {p.transactionRef}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-800">
                    {p.method}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                    {formatDateTime(p.paidAt)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                    {formatINR(p.amount)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusLabel status={p.status} />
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
