import {
  listBookings,
  listPayments,
  listRefunds,
  listWaitingList,
} from './booking.service.js';
import {
  listBuses,
  listRoutes,
  listSchedules,
  listSeatOccupancy,
} from './catalog.service.js';
import { mapUser } from '../utils/mappers.js';

/**
 * One round-trip hydration for BusGoContext. Customers only receive their
 * own commercial records; administrators receive the full operations view.
 */
export async function getBootstrapData(user) {
  const isAdmin = user.role === 'admin';

  const [
    buses,
    routes,
    schedules,
    bookings,
    payments,
    refunds,
    waitingList,
    seatOccupancy,
  ] = await Promise.all([
    listBuses(),
    listRoutes(),
    listSchedules(),
    listBookings({ user, scope: isAdmin ? 'all' : 'mine' }),
    listPayments({ user }),
    listRefunds({ user }),
    listWaitingList({ user }),
    listSeatOccupancy(),
  ]);

  return {
    user: mapUser(user),
    buses,
    routes,
    schedules,
    bookings,
    payments,
    refunds,
    waitingList,
    seatOccupancy,
  };
}
