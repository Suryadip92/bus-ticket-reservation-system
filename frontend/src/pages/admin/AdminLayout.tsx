import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  Bus,
  CalendarClock,
  Clock,
  CreditCard,
  LayoutDashboard,
  Map,
  Menu,
  RotateCcw,
  Settings,
  Ticket,
  Users,
  X,
} from 'lucide-react';

const NAV_ITEMS = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/buses', label: 'Manage Buses', icon: Bus },
  { to: '/admin/routes', label: 'Manage Routes', icon: Map },
  { to: '/admin/schedules', label: 'Manage Schedules', icon: CalendarClock },
  { to: '/admin/bookings', label: 'Manage Bookings', icon: Ticket },
  { to: '/admin/passengers', label: 'Manage Passengers', icon: Users },
  { to: '/admin/payments', label: 'Manage Payments', icon: CreditCard },
  { to: '/admin/refunds', label: 'Manage Refunds', icon: RotateCcw },
  { to: '/admin/waiting-list', label: 'Waiting List', icon: Clock },
  { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

export const AdminLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  const currentItem =
    NAV_ITEMS.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
    ) || NAV_ITEMS[0];

  const renderLinks = (onNavigate?: () => void) => (
    <nav aria-label="Admin sidebar" className="space-y-1 px-3 py-4">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-[#0F2942] text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]'
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:flex lg:flex-col">
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <Link
            to="/admin"
            className="font-display text-lg font-extrabold tracking-tight text-[#0F2942]"
          >
            BusGo Admin
          </Link>
        </div>
        <div className="flex-1 overflow-y-auto">{renderLinks()}</div>
        <div className="border-t border-slate-200 p-4">
          <Link
            to="/"
            className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Booking Site</span>
          </Link>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
              <span className="font-display text-lg font-extrabold text-[#0F2942]">
                BusGo Admin
              </span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {renderLinks(() => setSidebarOpen(false))}
            </div>
            <div className="border-t border-slate-200 p-4">
              <Link
                to="/"
                onClick={() => setSidebarOpen(false)}
                className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Booking Site</span>
              </Link>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin sidebar"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm">
              <span className="text-slate-400">Admin</span>
              <span className="text-slate-300">/</span>
              <span className="font-display font-semibold text-[#0F2942]">
                {currentItem.label}
              </span>
            </div>
          </div>

          <Link
            to="/search?from=Kolkata&to=Durgapur&date=2026-12-25"
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 whitespace-nowrap"
          >
            <span>Book Ticket</span>
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
