import React from 'react';
import { Link, useLocation } from 'react-router-dom';

export const Footer: React.FC = () => {
  const location = useLocation();
  if (location.pathname.startsWith('/admin')) return null;

  return (
    <footer className="no-print border-t border-slate-200 bg-slate-50 text-slate-600">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-1">
            <Link
              to="/"
              className="font-display text-xl font-extrabold tracking-tight text-[#0F2942]"
            >
              BusGo
            </Link>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Intercity bus ticket reservation and fleet operations across major Eastern and Northern Indian corridors.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900">Popular Corridors</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link
                  to="/search?from=Kolkata&to=Durgapur&date=2026-12-25"
                  className="hover:text-[#0F2942] hover:underline"
                >
                  Kolkata to Durgapur
                </Link>
              </li>
              <li>
                <Link
                  to="/search?from=Kolkata&to=Siliguri&date=2026-12-25"
                  className="hover:text-[#0F2942] hover:underline"
                >
                  Kolkata to Siliguri
                </Link>
              </li>
              <li>
                <Link
                  to="/search?from=Howrah&to=Bhubaneswar&date=2026-12-25"
                  className="hover:text-[#0F2942] hover:underline"
                >
                  Howrah to Bhubaneswar
                </Link>
              </li>
              <li>
                <Link
                  to="/search?from=Patna&to=Delhi&date=2026-12-28"
                  className="hover:text-[#0F2942] hover:underline"
                >
                  Patna to Delhi
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900">Passenger Tools</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link to="/search" className="hover:text-[#0F2942] hover:underline">
                  Search Schedules
                </Link>
              </li>
              <li>
                <Link to="/my-bookings" className="hover:text-[#0F2942] hover:underline">
                  My Bookings & Refunds
                </Link>
              </li>
              <li>
                <Link to="/profile" className="hover:text-[#0F2942] hover:underline">
                  Traveler Profile
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-[#0F2942] hover:underline">
                  Operations Admin Portal
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900">Support & Policy</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>24/7 Helpline: 1800-102-2874</li>
              <li>Support: helpdesk@busgo.in</li>
              <li>Esplanade Central Terminal, Kolkata</li>
              <li>Demo Cancellation Policy active</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>© 2026 BusGo Intercity Mobility. All rights reserved.</p>
          <p>Online Bus Ticket Reservation & Management Prototype</p>
        </div>
      </div>
    </footer>
  );
};
