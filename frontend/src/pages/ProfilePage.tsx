import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Save, ShieldCheck, UserCircle2 } from 'lucide-react';
import { useBusGo } from '../context/BusGoContext';
import { CITIES } from '../data/referenceData';
import { formatINR } from '../utils/formatters';

export const ProfilePage: React.FC = () => {
  const { user, bookings, refunds, addToast, updateUserProfile, switchDemoAccount } =
    useBusGo();

  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [phone, setPhone] = useState(user.phone);
  const [city, setCity] = useState(user.city);

  useEffect(() => {
    setName(user.name);
    setEmail(user.email);
    setPhone(user.phone);
    setCity(user.city);
  }, [user.id, user.name, user.email, user.phone, user.city]);

  const myBookings = bookings.filter((b) => b.userId === user.id);
  const totalSpent = myBookings
    .filter((b) => b.status !== 'Cancelled')
    .reduce((sum, b) => sum + b.totalFare, 0);
  const myRefunds = refunds.filter((r) =>
    myBookings.some((b) => b.id === r.bookingId)
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.includes('@')) {
      addToast({
        type: 'error',
        title: 'Invalid profile details',
        description: 'Enter a valid full name and email address.',
      });
      return;
    }
    await updateUserProfile({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      city,
    });
  };

  const switchAccount = async (preset: 'primary' | 'waitlist') => {
    const emailToUse =
      preset === 'primary' ? 'suryadip.das@busgo.in' : 'priya.sharma@gmail.com';
    await switchDemoAccount(emailToUse);
  };

  return (
    <div className="min-h-screen bg-slate-50 py-10">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#0F2942] sm:text-3xl">
              Traveler Profile & Session
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Manage your default passenger contact details or switch demo traveler accounts.
            </p>
          </div>
          <Link
            to="/admin"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#0F2942] px-5 text-sm font-semibold text-white hover:bg-[#163A5C]"
          >
            <ShieldCheck className="h-4 w-4 text-teal-400" />
            <span>Open Admin Dashboard</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Account Card */}
          <div className="space-y-6 lg:col-span-5">
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#0F2942] text-white">
                  <UserCircle2 className="h-8 w-8" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0F2942]">
                    {user.name}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {user.email} · {user.city}
                  </p>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-3 gap-3 border-t border-slate-100 pt-5 text-center">
                <div>
                  <p className="font-mono text-xl font-bold text-[#0F2942] tabular-nums">
                    {myBookings.length}
                  </p>
                  <p className="text-xs text-slate-500">Bookings</p>
                </div>
                <div>
                  <p className="font-mono text-xl font-bold text-teal-700 tabular-nums">
                    {formatINR(totalSpent)}
                  </p>
                  <p className="text-xs text-slate-500">Active Spend</p>
                </div>
                <div>
                  <p className="font-mono text-xl font-bold text-slate-700 tabular-nums">
                    {myRefunds.length}
                  </p>
                  <p className="text-xs text-slate-500">Refunds</p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h3 className="font-display text-sm font-bold text-[#0F2942]">
                Quick Demo Account Switcher
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Switch between sample passengers to inspect their bookings and waiting-list entries.
              </p>
              <div className="mt-4 space-y-2.5">
                <button
                  type="button"
                  onClick={() => switchAccount('primary')}
                  className={`flex w-full items-center justify-between rounded-lg border px-4 py-2.5 text-left text-xs font-semibold transition-colors ${
                    user.id === 'USR-01'
                      ? 'border-teal-600 bg-teal-50 text-teal-900'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span>Suryadip Das (Confirmed Bookings)</span>
                  <span className="font-mono text-[11px]">USR-01</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchAccount('waitlist')}
                  className={`flex w-full items-center justify-between rounded-lg border px-4 py-2.5 text-left text-xs font-semibold transition-colors ${
                    user.id === 'USR-08'
                      ? 'border-teal-600 bg-teal-50 text-teal-900'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span>Priya Sharma (Waiting List #1)</span>
                  <span className="font-mono text-[11px]">USR-08</span>
                </button>
              </div>
            </div>
          </div>

          {/* Profile Form */}
          <div className="lg:col-span-7">
            <form
              onSubmit={handleSave}
              className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8"
            >
              <h2 className="font-display text-lg font-bold text-[#0F2942]">
                Edit Traveler Profile
              </h2>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Home City
                  </label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
                  >
                    {CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-6 flex justify-end">
                <button
                  type="submit"
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-teal-600 px-6 text-sm font-semibold text-white hover:bg-teal-700"
                >
                  <Save className="h-4 w-4" />
                  <span>Save Profile</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
