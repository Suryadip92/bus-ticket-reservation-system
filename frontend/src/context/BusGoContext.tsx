import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  Booking,
  Bus,
  CheckoutDraft,
  Passenger,
  Payment,
  PaymentMethod,
  Refund,
  Route,
  Schedule,
  ToastMessage,
  UserProfile,
  WaitingListEntry,
} from '../types/busgo';
import {
  ApiError,
  BootstrapData,
  AuthResult,
  api,
  clearToken,
  getToken,
  setToken,
} from '../api/client';

const DEMO_EMAIL = 'suryadip.das@busgo.in';

// Placeholder only; the provider never renders application pages before the
// real profile has been loaded from MySQL.
const PLACEHOLDER_USER: UserProfile = {
  id: '',
  name: '',
  email: '',
  phone: '',
  city: '',
  role: 'Customer',
};

interface CreateBookingInput {
  scheduleId: string;
  passengers: Passenger[];
  selectedSeats: string[];
  paymentMethod: PaymentMethod;
  isWaitingList: boolean;
}

interface CreateBookingResult {
  ok: boolean;
  booking?: Booking;
  error?: string;
}

interface CancelBookingResult {
  ok: boolean;
  refund?: Refund;
  promotedPassenger?: string;
}

interface BusGoContextValue {
  isReady: boolean;
  buses: Bus[];
  routes: Route[];
  schedules: Schedule[];
  bookings: Booking[];
  payments: Payment[];
  refunds: Refund[];
  waitingList: WaitingListEntry[];
  user: UserProfile;
  checkoutDraft: CheckoutDraft | null;
  toasts: ToastMessage[];
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  setCheckoutDraft: (draft: CheckoutDraft | null) => void;
  getBookedSeatsForSchedule: (scheduleId: string) => string[];
  getAvailableSeatsCount: (scheduleId: string) => number;
  getScheduleDetails: (scheduleId: string) => {
    schedule: Schedule | undefined;
    bus: Bus | undefined;
    route: Route | undefined;
  };
  createBooking: (input: CreateBookingInput) => Promise<CreateBookingResult>;
  cancelBooking: (
    bookingId: string,
    cancelDate?: Date
  ) => Promise<CancelBookingResult>;
  promoteWaitingListEntry: (waitingId: string) => Promise<{ ok: boolean; error?: string }>;
  addBus: (bus: Omit<Bus, 'id'>) => Promise<void>;
  updateBus: (bus: Bus) => Promise<void>;
  deleteBus: (busId: string) => Promise<void>;
  addRoute: (route: Omit<Route, 'id'>) => Promise<void>;
  updateRoute: (route: Route) => Promise<void>;
  deleteRoute: (routeId: string) => Promise<void>;
  addSchedule: (schedule: Omit<Schedule, 'id'>) => Promise<void>;
  updateSchedule: (schedule: Schedule) => Promise<void>;
  deleteSchedule: (scheduleId: string) => Promise<void>;
  updateUserProfile: (profile: Partial<UserProfile>) => Promise<boolean>;
  switchDemoAccount: (email: string) => Promise<boolean>;
  resetDemoData: () => Promise<void>;
}

const BusGoContext = createContext<BusGoContextValue | undefined>(undefined);

function messageFromError(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export const BusGoProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isReady, setIsReady] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);
  const [bootAttempt, setBootAttempt] = useState(0);

  const [buses, setBuses] = useState<Bus[]>([]);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [refunds, setRefunds] = useState<Refund[]>([]);
  const [waitingList, setWaitingList] = useState<WaitingListEntry[]>([]);
  const [seatOccupancy, setSeatOccupancy] = useState<Record<string, string[]>>({});
  const [user, setUserState] = useState<UserProfile>(PLACEHOLDER_USER);
  const [checkoutDraft, setCheckoutDraftState] = useState<CheckoutDraft | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const addToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { ...toast, id }]);
      setTimeout(() => {
        dismissToast(id);
      }, 5000);
    },
    [dismissToast]
  );

  const applyBootstrap = useCallback((data: BootstrapData) => {
    setBuses(data.buses);
    setRoutes(data.routes);
    setSchedules(data.schedules);
    setBookings(data.bookings);
    setPayments(data.payments);
    setRefunds(data.refunds);
    setWaitingList(data.waitingList);
    setSeatOccupancy(data.seatOccupancy ?? {});
    setUserState(data.user);
  }, []);

  const refreshData = useCallback(async () => {
    const data = await api.get<BootstrapData>('/bootstrap');
    applyBootstrap(data);
    return data;
  }, [applyBootstrap]);

  useEffect(() => {
    let cancelled = false;

    const boot = async () => {
      setIsReady(false);
      setBootError(null);

      try {
        let bootstrap: BootstrapData | null = null;

        if (getToken()) {
          try {
            await api.get<UserProfile>('/auth/me');
            bootstrap = await api.get<BootstrapData>('/bootstrap');
          } catch {
            clearToken();
          }
        }

        if (!bootstrap) {
          const auth = await api.post<AuthResult>(
            '/auth/demo-login',
            { email: DEMO_EMAIL },
            { auth: false }
          );
          setToken(auth.token);
          setUserState(auth.user);
          bootstrap = await api.get<BootstrapData>('/bootstrap');
        }

        if (!cancelled) {
          applyBootstrap(bootstrap);
          setIsReady(true);
        }
      } catch (error) {
        if (!cancelled) {
          setBootError(
            messageFromError(
              error,
              'The BusGo API is unavailable. Start the backend and reload this page.'
            )
          );
          setIsReady(true);
        }
      }
    };

    void boot();
    return () => {
      cancelled = true;
    };
  }, [applyBootstrap, bootAttempt]);

  const setCheckoutDraft = useCallback((draft: CheckoutDraft | null) => {
    setCheckoutDraftState(draft);
  }, []);

  const getScheduleDetails = useCallback(
    (scheduleId: string) => {
      const schedule = schedules.find((item) => item.id === scheduleId);
      const bus = schedule ? buses.find((item) => item.id === schedule.busId) : undefined;
      const route = schedule ? routes.find((item) => item.id === schedule.routeId) : undefined;
      return { schedule, bus, route };
    },
    [schedules, buses, routes]
  );

  const getBookedSeatsForSchedule = useCallback(
    (scheduleId: string): string[] => {
      const fromDatabase = seatOccupancy[scheduleId];
      if (fromDatabase) return fromDatabase;

      // Fallback for older API responses: derive from visible confirmed bookings.
      const booked: string[] = [];
      for (const booking of bookings) {
        if (booking.scheduleId === scheduleId && booking.status === 'Confirmed') {
          booked.push(...booking.seatNumbers);
        }
      }
      return booked;
    },
    [seatOccupancy, bookings]
  );

  const getAvailableSeatsCount = useCallback(
    (scheduleId: string): number => {
      const schedule = schedules.find((item) => item.id === scheduleId);
      if (!schedule) return 0;
      const bus = buses.find((item) => item.id === schedule.busId);
      if (!bus) return 0;
      const booked = getBookedSeatsForSchedule(scheduleId);
      return Math.max(0, bus.totalSeats - booked.length);
    },
    [schedules, buses, getBookedSeatsForSchedule]
  );

  const createBooking = useCallback(
    async (input: CreateBookingInput): Promise<CreateBookingResult> => {
      try {
        const result = await api.post<{ booking: Booking }>('/bookings', input);
        await refreshData();
        setCheckoutDraftState(null);
        return { ok: true, booking: result.booking };
      } catch (error) {
        // Refresh so the seat map reflects any booking that won the race.
        try {
          await refreshData();
        } catch {
          // Keep the original booking error.
        }
        return {
          ok: false,
          error: messageFromError(error, 'Could not complete the booking.'),
        };
      }
    },
    [refreshData]
  );

  const cancelBooking = useCallback(
    async (bookingId: string, cancelDate: Date = new Date()): Promise<CancelBookingResult> => {
      try {
        const result = await api.post<{
          booking: Booking;
          refund: Refund;
          promotedPassenger?: string;
        }>(`/bookings/${bookingId}/cancel`, {
          cancelledAt: cancelDate.toISOString(),
        });

        await refreshData();

        addToast({
          type: 'success',
          title: `Ticket ${result.booking.pnr} cancelled`,
          description: `Refund of ₹${result.refund.refundAmount} (${result.refund.refundPercentage}%) processed under the BusGo refund policy.`,
        });

        if (result.promotedPassenger) {
          addToast({
            type: 'info',
            title: 'Waiting list auto-confirmed',
            description: `${result.promotedPassenger} has been assigned the released seat.`,
          });
        }

        return {
          ok: true,
          refund: result.refund,
          promotedPassenger: result.promotedPassenger,
        };
      } catch (error) {
        addToast({
          type: 'error',
          title: 'Cancellation failed',
          description: messageFromError(error, 'Could not cancel this booking.'),
        });
        return { ok: false };
      }
    },
    [refreshData, addToast]
  );

  const promoteWaitingListEntry = useCallback(
    async (waitingId: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const result = await api.post<{ booking: Booking }>(
          `/waiting-list/${waitingId}/promote`
        );
        await refreshData();
        addToast({
          type: 'success',
          title: 'Waiting passenger confirmed',
          description: `${result.booking.passengers[0]?.fullName ?? 'Passenger'} assigned seat ${result.booking.seatNumbers.join(', ')}.`,
        });
        return { ok: true };
      } catch (error) {
        const message = messageFromError(error, 'Could not confirm this waiting entry.');
        addToast({
          type: 'warning',
          title: 'No seats available yet',
          description: message,
        });
        return { ok: false, error: message };
      }
    },
    [refreshData, addToast]
  );

  const addBus = useCallback(
    async (busData: Omit<Bus, 'id'>): Promise<void> => {
      try {
        const created = await api.post<Bus>('/buses', busData);
        await refreshData();
        addToast({ type: 'success', title: `Added bus ${created.name}` });
      } catch (error) {
        addToast({
          type: 'error',
          title: 'Could not add bus',
          description: messageFromError(error, 'The fleet record was rejected.'),
        });
      }
    },
    [refreshData, addToast]
  );

  const updateBus = useCallback(
    async (bus: Bus): Promise<void> => {
      try {
        await api.put<Bus>(`/buses/${bus.id}`, bus);
        await refreshData();
        addToast({ type: 'success', title: `Updated bus ${bus.name}` });
      } catch (error) {
        addToast({
          type: 'error',
          title: 'Could not update bus',
          description: messageFromError(error, 'The fleet record was rejected.'),
        });
      }
    },
    [refreshData, addToast]
  );

  const deleteBus = useCallback(
    async (busId: string): Promise<void> => {
      try {
        await api.del<{ deleted: boolean }>(`/buses/${busId}`);
        await refreshData();
        addToast({ type: 'info', title: 'Bus removed from fleet' });
      } catch (error) {
        addToast({
          type: 'error',
          title: 'Could not delete bus',
          description: messageFromError(error, 'This bus may still be used by a schedule.'),
        });
      }
    },
    [refreshData, addToast]
  );

  const addRoute = useCallback(
    async (routeData: Omit<Route, 'id'>): Promise<void> => {
      try {
        const created = await api.post<Route>('/routes', routeData);
        await refreshData();
        addToast({
          type: 'success',
          title: `Added route ${created.source} → ${created.destination}`,
        });
      } catch (error) {
        addToast({
          type: 'error',
          title: 'Could not add route',
          description: messageFromError(error, 'The route was rejected.'),
        });
      }
    },
    [refreshData, addToast]
  );

  const updateRoute = useCallback(
    async (route: Route): Promise<void> => {
      try {
        await api.put<Route>(`/routes/${route.id}`, route);
        await refreshData();
        addToast({
          type: 'success',
          title: `Updated route ${route.source} → ${route.destination}`,
        });
      } catch (error) {
        addToast({
          type: 'error',
          title: 'Could not update route',
          description: messageFromError(error, 'The route was rejected.'),
        });
      }
    },
    [refreshData, addToast]
  );

  const deleteRoute = useCallback(
    async (routeId: string): Promise<void> => {
      try {
        await api.del<{ deleted: boolean }>(`/routes/${routeId}`);
        await refreshData();
        addToast({ type: 'info', title: 'Route deleted' });
      } catch (error) {
        addToast({
          type: 'error',
          title: 'Could not delete route',
          description: messageFromError(error, 'This route may still be used by a schedule.'),
        });
      }
    },
    [refreshData, addToast]
  );

  const addSchedule = useCallback(
    async (scheduleData: Omit<Schedule, 'id'>): Promise<void> => {
      try {
        await api.post<Schedule>('/schedules', scheduleData);
        await refreshData();
        addToast({ type: 'success', title: 'New schedule published' });
      } catch (error) {
        addToast({
          type: 'error',
          title: 'Could not publish schedule',
          description: messageFromError(error, 'The trip was rejected.'),
        });
      }
    },
    [refreshData, addToast]
  );

  const updateSchedule = useCallback(
    async (schedule: Schedule): Promise<void> => {
      try {
        await api.put<Schedule>(`/schedules/${schedule.id}`, schedule);
        await refreshData();
        addToast({ type: 'success', title: 'Schedule updated' });
      } catch (error) {
        addToast({
          type: 'error',
          title: 'Could not update schedule',
          description: messageFromError(error, 'The trip was rejected.'),
        });
      }
    },
    [refreshData, addToast]
  );

  const deleteSchedule = useCallback(
    async (scheduleId: string): Promise<void> => {
      try {
        await api.del<{ deleted: boolean }>(`/schedules/${scheduleId}`);
        await refreshData();
        addToast({ type: 'info', title: 'Schedule deleted' });
      } catch (error) {
        addToast({
          type: 'error',
          title: 'Could not delete schedule',
          description: messageFromError(error, 'This trip may already have bookings.'),
        });
      }
    },
    [refreshData, addToast]
  );

  const updateUserProfile = useCallback(
    async (profile: Partial<UserProfile>): Promise<boolean> => {
      try {
        const result = await api.put<AuthResult>('/auth/me', {
          name: profile.name,
          email: profile.email,
          phone: profile.phone,
          city: profile.city,
        });
        setToken(result.token);
        setUserState(result.user);
        addToast({
          type: 'success',
          title: 'Profile updated',
          description: 'Traveler details saved to the BusGo database.',
        });
        return true;
      } catch (error) {
        addToast({
          type: 'error',
          title: 'Could not update profile',
          description: messageFromError(error, 'The profile was rejected.'),
        });
        return false;
      }
    },
    [addToast]
  );

  const switchDemoAccount = useCallback(
    async (email: string): Promise<boolean> => {
      try {
        const auth = await api.post<AuthResult>(
          '/auth/demo-login',
          { email },
          { auth: false }
        );
        setToken(auth.token);
        setUserState(auth.user);
        await refreshData();
        addToast({ type: 'info', title: `Signed in as ${auth.user.name}` });
        return true;
      } catch (error) {
        addToast({
          type: 'error',
          title: 'Could not switch account',
          description: messageFromError(error, 'That demo account is unavailable.'),
        });
        return false;
      }
    },
    [refreshData, addToast]
  );

  const resetDemoData = useCallback(async (): Promise<void> => {
    try {
      await refreshData();
      addToast({
        type: 'success',
        title: 'Database data reloaded',
        description: 'Buses, routes, schedules, bookings and refunds were re-read from MySQL.',
      });
    } catch (error) {
      addToast({
        type: 'error',
        title: 'Reload failed',
        description: messageFromError(error, 'Could not reload the database state.'),
      });
    }
  }, [refreshData, addToast]);

  if (!isReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-teal-600" />
          <p className="text-sm font-medium text-slate-600">Connecting to BusGo database…</p>
        </div>
      </div>
    );
  }

  if (bootError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h1 className="font-display text-xl font-bold text-[#0F2942]">
            BusGo API unavailable
          </h1>
          <p className="mt-2 text-sm text-slate-600">{bootError}</p>
          <ol className="mt-4 space-y-1 text-left text-xs text-slate-500">
            <li>1. Run the SQL setup in MySQL Workbench.</li>
            <li>2. Start the backend with npm start (port 5000).</li>
            <li>3. Reload this page.</li>
          </ol>
          <button
            type="button"
            onClick={() => setBootAttempt((value) => value + 1)}
            className="mt-6 inline-flex h-10 items-center justify-center rounded-xl bg-teal-600 px-5 text-sm font-semibold text-white hover:bg-teal-700"
          >
            Retry connection
          </button>
        </div>
      </div>
    );
  }

  return (
    <BusGoContext.Provider
      value={{
        isReady,
        buses,
        routes,
        schedules,
        bookings,
        payments,
        refunds,
        waitingList,
        user,
        checkoutDraft,
        toasts,
        addToast,
        dismissToast,
        setCheckoutDraft,
        getBookedSeatsForSchedule,
        getAvailableSeatsCount,
        getScheduleDetails,
        createBooking,
        cancelBooking,
        promoteWaitingListEntry,
        addBus,
        updateBus,
        deleteBus,
        addRoute,
        updateRoute,
        deleteRoute,
        addSchedule,
        updateSchedule,
        deleteSchedule,
        updateUserProfile,
        switchDemoAccount,
        resetDemoData,
      }}
    >
      {children}
    </BusGoContext.Provider>
  );
};

export function useBusGo(): BusGoContextValue {
  const ctx = useContext(BusGoContext);
  if (!ctx) {
    throw new Error('useBusGo must be used within BusGoProvider');
  }
  return ctx;
}
