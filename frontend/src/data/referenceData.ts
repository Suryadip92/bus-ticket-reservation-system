// Static reference values used by forms and charts. All operational data
// (buses, routes, schedules, bookings, payments, refunds, waiting list) is
// loaded from the BusGo MySQL API.

export const CITIES = [
  'Kolkata',
  'Howrah',
  'Durgapur',
  'Asansol',
  'Siliguri',
  'Bardhaman',
  'Delhi',
  'Bhubaneswar',
  'Patna',
  'Ranchi',
];

// Historical monthly baseline shown alongside the live database totals in the
// administrator dashboards.
export const HISTORICAL_MONTHLY_TRENDS = [
  { month: 'Jun', bookings: 142, cancellations: 11, revenue: 94200 },
  { month: 'Jul', bookings: 168, cancellations: 14, revenue: 112800 },
  { month: 'Aug', bookings: 156, cancellations: 9, revenue: 105400 },
  { month: 'Sep', bookings: 189, cancellations: 13, revenue: 129600 },
  { month: 'Oct', bookings: 234, cancellations: 18, revenue: 164500 },
  { month: 'Nov', bookings: 212, cancellations: 15, revenue: 151200 },
];
