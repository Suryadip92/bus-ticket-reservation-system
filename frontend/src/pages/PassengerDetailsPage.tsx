import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, UserCheck } from 'lucide-react';
import { useBusGo } from '../context/BusGoContext';
import { Passenger } from '../types/busgo';
import { formatDisplayDate, formatINR } from '../utils/formatters';

interface PassengerFormRow {
  seatNumber: string;
  fullName: string;
  age: string;
  gender: 'Male' | 'Female' | 'Other';
  email: string;
  phone: string;
}

interface RowErrors {
  fullName?: string;
  age?: string;
  email?: string;
  phone?: string;
}

export const PassengerDetailsPage: React.FC = () => {
  const navigate = useNavigate();
  const { checkoutDraft, setCheckoutDraft, getScheduleDetails, user, addToast } = useBusGo();

  const { schedule, bus, route } = getScheduleDetails(checkoutDraft?.scheduleId || '');

  const [rows, setRows] = useState<PassengerFormRow[]>(() => {
    if (!checkoutDraft) return [];
    if (checkoutDraft.passengers.length === checkoutDraft.selectedSeats.length) {
      return checkoutDraft.passengers.map((p) => ({
        seatNumber: p.seatNumber,
        fullName: p.fullName,
        age: String(p.age),
        gender: p.gender,
        email: p.email,
        phone: p.phone,
      }));
    }
    return checkoutDraft.selectedSeats.map((seat, idx) => ({
      seatNumber: seat,
      fullName: idx === 0 ? user.name : '',
      age: idx === 0 ? '24' : '',
      gender: 'Male',
      email: idx === 0 ? user.email : '',
      phone: idx === 0 ? user.phone : '',
    }));
  });

  const [errors, setErrors] = useState<RowErrors[]>([]);

  useEffect(() => {
    if (!checkoutDraft || !schedule) return;
    if (rows.length === 0 && checkoutDraft.selectedSeats.length > 0) {
      setRows(
        checkoutDraft.selectedSeats.map((seat) => ({
          seatNumber: seat,
          fullName: '',
          age: '',
          gender: 'Male',
          email: '',
          phone: '',
        }))
      );
    }
  }, [checkoutDraft, schedule, rows.length]);

  if (!checkoutDraft || !schedule || !bus || !route) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-[#0F2942]">
          No active seat selection
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Please search for a bus and pick your seats before entering passenger details.
        </p>
        <Link
          to="/search"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#0F2942] px-5 py-2.5 text-sm font-semibold text-white"
        >
          <span>Search Buses</span>
        </Link>
      </div>
    );
  }

  const updateRow = (idx: number, field: keyof PassengerFormRow, value: string) => {
    setRows((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
    setErrors((prev) =>
      prev.map((err, i) => (i === idx ? { ...err, [field]: undefined } : err))
    );
  };

  const applyPrimaryContactToAll = () => {
    if (rows.length < 2) return;
    const primaryEmail = rows[0].email;
    const primaryPhone = rows[0].phone;
    setRows((prev) =>
      prev.map((row, idx) =>
        idx === 0 ? row : { ...row, email: primaryEmail, phone: primaryPhone }
      )
    );
    addToast({
      type: 'info',
      title: 'Contact details copied',
      description: 'Email and phone applied to all passengers.',
    });
  };

  const validateAll = (): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const newErrors: RowErrors[] = rows.map((r) => {
      const err: RowErrors = {};
      if (!r.fullName.trim() || r.fullName.trim().length < 2) {
        err.fullName = 'Enter full name (min 2 characters)';
      }
      const ageNum = Number(r.age);
      if (!r.age || isNaN(ageNum) || ageNum < 1 || ageNum > 105) {
        err.age = 'Enter valid age (1–105)';
      }
      if (!emailRegex.test(r.email.trim())) {
        err.email = 'Enter a valid email address';
      }
      const digits = r.phone.replace(/\D/g, '');
      if (digits.length < 10) {
        err.phone = 'Enter a valid 10-digit phone number';
      }
      return err;
    });

    setErrors(newErrors);
    return newErrors.every((e) => Object.keys(e).length === 0);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateAll()) {
      addToast({
        type: 'error',
        title: 'Please check passenger fields',
        description: 'Some required passenger information is missing or invalid.',
      });
      return;
    }

    const validatedPassengers: Passenger[] = rows.map((r, idx) => ({
      id: `PAX-${Date.now()}-${idx}`,
      fullName: r.fullName.trim(),
      age: Number(r.age),
      gender: r.gender,
      email: r.email.trim(),
      phone: r.phone.trim(),
      seatNumber: r.seatNumber,
    }));

    setCheckoutDraft({
      ...checkoutDraft,
      passengers: validatedPassengers,
    });
    navigate('/payment');
  };

  const totalFare = checkoutDraft.selectedSeats.length * schedule.fare;

  return (
    <div className="min-h-screen bg-slate-50 py-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => navigate(`/seats/${schedule.id}`)}
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0F2942]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to seat selection</span>
        </button>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <form onSubmit={handleSubmit} noValidate className="space-y-6 lg:col-span-8">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#0F2942]">
                  Passenger Information
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Enter traveler details matching government ID for each selected seat.
                </p>
              </div>
              {rows.length > 1 && (
                <button
                  type="button"
                  onClick={applyPrimaryContactToAll}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <UserCheck className="h-3.5 w-3.5 text-teal-600" />
                  <span>Copy contact to all</span>
                </button>
              )}
            </div>

            {rows.map((row, idx) => {
              const rowErr = errors[idx] || {};
              return (
                <div
                  key={row.seatNumber}
                  className="rounded-xl border border-slate-200 bg-white p-6"
                >
                  <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-3">
                    <h2 className="font-display text-base font-bold text-[#0F2942]">
                      Passenger {idx + 1}
                    </h2>
                    <span className="font-mono text-xs font-semibold text-teal-700">
                      {checkoutDraft.isWaitingList
                        ? `Waiting Slot ${row.seatNumber}`
                        : `Seat ${row.seatNumber}`}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                    <div className="sm:col-span-6">
                      <label className="block text-xs font-semibold text-slate-700">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        value={row.fullName}
                        onChange={(e) => updateRow(idx, 'fullName', e.target.value)}
                        placeholder="e.g., Suryadip Das"
                        className={`mt-1.5 h-11 w-full rounded-lg border px-3.5 text-sm text-slate-900 focus:outline-none ${
                          rowErr.fullName
                            ? 'border-red-500 bg-red-50'
                            : 'border-slate-300 bg-white focus:border-[#0F2942]'
                        }`}
                      />
                      {rowErr.fullName && (
                        <p className="mt-1 text-xs text-red-600">{rowErr.fullName}</p>
                      )}
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-xs font-semibold text-slate-700">
                        Age *
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={105}
                        value={row.age}
                        onChange={(e) => updateRow(idx, 'age', e.target.value)}
                        placeholder="24"
                        className={`mt-1.5 h-11 w-full rounded-lg border px-3.5 text-sm text-slate-900 tabular-nums focus:outline-none ${
                          rowErr.age
                            ? 'border-red-500 bg-red-50'
                            : 'border-slate-300 bg-white focus:border-[#0F2942]'
                        }`}
                      />
                      {rowErr.age && (
                        <p className="mt-1 text-xs text-red-600">{rowErr.age}</p>
                      )}
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-xs font-semibold text-slate-700">
                        Gender *
                      </label>
                      <select
                        value={row.gender}
                        onChange={(e) =>
                          updateRow(
                            idx,
                            'gender',
                            e.target.value as 'Male' | 'Female' | 'Other'
                          )
                        }
                        className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>

                    <div className="sm:col-span-6">
                      <label className="block text-xs font-semibold text-slate-700">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        value={row.email}
                        onChange={(e) => updateRow(idx, 'email', e.target.value)}
                        placeholder="traveler@example.com"
                        className={`mt-1.5 h-11 w-full rounded-lg border px-3.5 text-sm text-slate-900 focus:outline-none ${
                          rowErr.email
                            ? 'border-red-500 bg-red-50'
                            : 'border-slate-300 bg-white focus:border-[#0F2942]'
                        }`}
                      />
                      {rowErr.email && (
                        <p className="mt-1 text-xs text-red-600">{rowErr.email}</p>
                      )}
                    </div>

                    <div className="sm:col-span-6">
                      <label className="block text-xs font-semibold text-slate-700">
                        Phone Number *
                      </label>
                      <input
                        type="tel"
                        value={row.phone}
                        onChange={(e) => updateRow(idx, 'phone', e.target.value)}
                        placeholder="+91 98304 51290"
                        className={`mt-1.5 h-11 w-full rounded-lg border px-3.5 text-sm text-slate-900 tabular-nums focus:outline-none ${
                          rowErr.phone
                            ? 'border-red-500 bg-red-50'
                            : 'border-slate-300 bg-white focus:border-[#0F2942]'
                        }`}
                      />
                      {rowErr.phone && (
                        <p className="mt-1 text-xs text-red-600">{rowErr.phone}</p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-teal-600 px-8 text-sm font-semibold text-white transition-colors hover:bg-teal-700"
              >
                <span>Continue to Payment</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>

          {/* Right: Summary Sidebar */}
          <aside className="lg:col-span-4">
            <div className="sticky top-24 rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-lg font-bold text-[#0F2942]">
                Journey Summary
              </h2>

              <div className="mt-4 space-y-3 border-b border-slate-100 pb-4 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Bus & Type</p>
                  <p className="font-semibold text-slate-900">
                    {bus.name} ({bus.busType})
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Route</p>
                  <p className="font-semibold text-slate-900">
                    {route.source} → {route.destination}
                  </p>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Date</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatDisplayDate(schedule.journeyDate)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Timing</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {schedule.departureTime} – {schedule.arrivalTime}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">
                    {checkoutDraft.isWaitingList ? 'Waiting Slots' : 'Selected Seats'}
                  </span>
                  <span className="font-mono font-semibold text-[#0F2942]">
                    {checkoutDraft.selectedSeats.join(', ')}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between">
                <span className="text-sm font-medium text-slate-600">
                  Total Fare ({checkoutDraft.selectedSeats.length} × {formatINR(schedule.fare)})
                </span>
                <span className="font-mono text-2xl font-bold text-[#0F2942] tabular-nums">
                  {formatINR(totalFare)}
                </span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
