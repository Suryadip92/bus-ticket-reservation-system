import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  CreditCard,
  Loader2,
  Lock,
  Smartphone,
} from 'lucide-react';
import { useBusGo } from '../context/BusGoContext';
import { PaymentMethod } from '../types/busgo';
import { formatDisplayDate, formatINR } from '../utils/formatters';

export const PaymentPage: React.FC = () => {
  const navigate = useNavigate();
  const { checkoutDraft, getScheduleDetails, createBooking, addToast } = useBusGo();

  const [method, setMethod] = useState<PaymentMethod>('UPI');
  const [upiId, setUpiId] = useState('suryadip@okaxis');
  const [cardNumber, setCardNumber] = useState('4532 8910 2234 7781');
  const [cardExpiry, setCardExpiry] = useState('08/29');
  const [cardCvv, setCardCvv] = useState('418');
  const [bankName, setBankName] = useState('State Bank of India');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const { schedule, bus, route } = getScheduleDetails(checkoutDraft?.scheduleId || '');

  if (
    !checkoutDraft ||
    checkoutDraft.passengers.length === 0 ||
    !schedule ||
    !bus ||
    !route
  ) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-[#0F2942]">
          No pending payment session
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Please select your bus seats and complete passenger details before proceeding to payment.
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

  const totalFare = checkoutDraft.passengers.length * schedule.fare;

  const handlePayNow = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (method === 'UPI' && !upiId.includes('@')) {
      setErrorMsg('Please enter a valid UPI ID (e.g., name@okbank).');
      return;
    }

    if (method === 'Debit Card' || method === 'Credit Card') {
      const digits = cardNumber.replace(/\s+/g, '');
      if (digits.length < 12) {
        setErrorMsg('Please enter a valid card number.');
        return;
      }
      if (!/^\d{2}\/\d{2}$/.test(cardExpiry.trim())) {
        setErrorMsg('Enter card expiry in MM/YY format.');
        return;
      }
      if (cardCvv.trim().length < 3) {
        setErrorMsg('Enter a valid 3-digit CVV.');
        return;
      }
    }

    setIsProcessing(true);

    try {
      // Keep the existing gateway animation while the real transaction runs.
      await new Promise((resolve) => setTimeout(resolve, 700));

      const result = await createBooking({
        scheduleId: schedule.id,
        passengers: checkoutDraft.passengers,
        selectedSeats: checkoutDraft.selectedSeats,
        paymentMethod: method,
        isWaitingList: checkoutDraft.isWaitingList,
      });

      if (result.ok && result.booking) {
        addToast({
          type: 'success',
          title: checkoutDraft.isWaitingList
            ? `Waiting List Confirmed (${result.booking.pnr})`
            : `Booking Confirmed (${result.booking.pnr})`,
          description: `Payment of ${formatINR(totalFare)} via ${method} succeeded.`,
        });
        navigate(`/confirmation/${result.booking.pnr}`);
      } else {
        setErrorMsg(result.error || 'Could not complete booking.');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const methods: { id: PaymentMethod; label: string; icon: React.ReactNode }[] = [
    { id: 'UPI', label: 'UPI', icon: <Smartphone className="h-4 w-4" /> },
    { id: 'Debit Card', label: 'Debit Card', icon: <CreditCard className="h-4 w-4" /> },
    { id: 'Credit Card', label: 'Credit Card', icon: <CreditCard className="h-4 w-4" /> },
    { id: 'Net Banking', label: 'Net Banking', icon: <Building2 className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen bg-slate-50 py-8">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => navigate('/passenger-details')}
          disabled={isProcessing}
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0F2942] disabled:opacity-50"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to passenger details</span>
        </button>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#0F2942]">
                    Simulated Payment Checkout
                  </h1>
                  <p className="mt-1 text-xs text-slate-500">
                    Frontend-only payment simulation. No real bank or gateway transaction is performed.
                  </p>
                </div>
                <Lock className="h-5 w-5 text-teal-600 shrink-0" />
              </div>

              {/* Payment Method Tabs */}
              <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {methods.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    disabled={isProcessing}
                    onClick={() => {
                      setMethod(m.id);
                      setErrorMsg('');
                    }}
                    className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-xs font-semibold transition-colors ${
                      method === m.id
                        ? 'border-[#0F2942] bg-[#0F2942] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {m.icon}
                    <span>{m.label}</span>
                  </button>
                ))}
              </div>

              <form onSubmit={handlePayNow} className="mt-6 space-y-5">
                {method === 'UPI' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      UPI ID / VPA
                    </label>
                    <input
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="username@upi"
                      disabled={isProcessing}
                      className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
                    />
                    <p className="mt-1.5 text-xs text-slate-500">
                      Supports BHIM, Google Pay, PhonePe, and Paytm handles (simulated).
                    </p>
                  </div>
                )}

                {(method === 'Debit Card' || method === 'Credit Card') && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        {method} Number
                      </label>
                      <input
                        type="text"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        disabled={isProcessing}
                        className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 font-mono text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Expiry (MM/YY)
                        </label>
                        <input
                          type="text"
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                          disabled={isProcessing}
                          className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 font-mono text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          CVV
                        </label>
                        <input
                          type="password"
                          maxLength={4}
                          value={cardCvv}
                          onChange={(e) => setCardCvv(e.target.value)}
                          disabled={isProcessing}
                          className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3.5 font-mono text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {method === 'Net Banking' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Select Bank
                    </label>
                    <select
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      disabled={isProcessing}
                      className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
                    >
                      <option>State Bank of India</option>
                      <option>HDFC Bank</option>
                      <option>ICICI Bank</option>
                      <option>Axis Bank</option>
                      <option>Punjab National Bank</option>
                    </select>
                  </div>
                )}

                {errorMsg && (
                  <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isProcessing}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-teal-700 disabled:cursor-wait disabled:bg-teal-700"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Processing payment & generating PNR...</span>
                    </>
                  ) : (
                    <span>Pay Now · {formatINR(totalFare)}</span>
                  )}
                </button>
              </form>
            </div>
          </div>

          <aside className="lg:col-span-5">
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-lg font-bold text-[#0F2942]">
                Order Summary
              </h2>
              <div className="mt-4 space-y-3 border-b border-slate-100 pb-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Bus</span>
                  <span className="font-semibold text-slate-900">{bus.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Route</span>
                  <span className="font-semibold text-slate-900">
                    {route.source} → {route.destination}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Date</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatDisplayDate(schedule.journeyDate)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Passengers</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {checkoutDraft.passengers.length}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">
                    {checkoutDraft.isWaitingList ? 'Waiting Slots' : 'Seats'}
                  </span>
                  <span className="font-mono font-semibold text-teal-700">
                    {checkoutDraft.selectedSeats.join(', ')}
                  </span>
                </div>
              </div>

              <div className="mt-4 space-y-2 text-xs text-slate-600">
                {checkoutDraft.passengers.map((p, idx) => (
                  <div key={p.id || idx} className="flex justify-between">
                    <span>
                      {p.fullName} ({p.age} · {p.gender})
                    </span>
                    <span className="font-mono font-medium">{p.seatNumber}</span>
                  </div>
                ))}
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-200 pt-4">
                <span className="text-sm font-semibold text-slate-700">Amount Payable</span>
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
