import React from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { useBusGo } from '../../context/BusGoContext';

export const AdminSettingsPage: React.FC = () => {
  const {
    buses,
    routes,
    schedules,
    bookings,
    payments,
    refunds,
    waitingList,
    resetDemoData,
    addToast,
  } = useBusGo();

  const handleExportSnapshot = () => {
    const snapshot = {
      exportedAt: new Date().toISOString(),
      buses,
      routes,
      schedules,
      bookings,
      payments,
      refunds,
      waitingList,
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `busgo-database-snapshot.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    addToast({
      type: 'success',
      title: 'Snapshot exported',
      description: 'Saved busgo-database-snapshot.json',
    });
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0F2942]">
          System Settings & Data Controls
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Inspect the live MySQL dataset, export a JSON snapshot, or reload the current records from the database.
        </p>
      </div>

      {/* Persistence Summary */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-display text-base font-bold text-[#0F2942]">
          MySQL Dataset Summary
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-lg bg-slate-50 p-3.5">
            <p className="text-xs text-slate-500">Buses</p>
            <p className="mt-1 font-mono text-xl font-bold text-[#0F2942] tabular-nums">
              {buses.length}
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 p-3.5">
            <p className="text-xs text-slate-500">Routes</p>
            <p className="mt-1 font-mono text-xl font-bold text-[#0F2942] tabular-nums">
              {routes.length}
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 p-3.5">
            <p className="text-xs text-slate-500">Schedules</p>
            <p className="mt-1 font-mono text-xl font-bold text-[#0F2942] tabular-nums">
              {schedules.length}
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 p-3.5">
            <p className="text-xs text-slate-500">Bookings</p>
            <p className="mt-1 font-mono text-xl font-bold text-[#0F2942] tabular-nums">
              {bookings.length}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-100 pt-5">
          <button
            type="button"
            onClick={handleExportSnapshot}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Download className="h-4 w-4 text-teal-600" />
            <span>Export JSON Snapshot</span>
          </button>

          <button
            type="button"
            onClick={() => void resetDemoData()}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-teal-600 px-4 text-sm font-semibold text-white hover:bg-teal-700"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Reload Database Data</span>
          </button>
        </div>
      </div>

      {/* Business Logic Reference */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-display text-base font-bold text-[#0F2942]">
          Active Reservation & Refund Rules (Demo Configuration)
        </h2>
        <ul className="mt-3 space-y-2 text-sm text-slate-600">
          <li>• Maximum 6 seats per PNR booking; duplicate seat booking on the same schedule is blocked.</li>
          <li>• Demo Refund Policy: &gt;24h = 90%, 12–24h = 75%, 4–12h = 50%, &lt;4h = 0%.</li>
          <li>• Cancelled bookings immediately release seats and auto-confirm the earliest waiting-list passenger.</li>
        </ul>
      </div>
    </div>
  );
};
