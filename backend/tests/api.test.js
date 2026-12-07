import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { closePool } from '../src/config/database.js';

const app = createApp();

const ADMIN = { email: 'suryadip.das@busgo.in', password: 'Passw0rd!' };
const CUSTOMER = { email: 'priya.sharma@gmail.com', password: 'Passw0rd!' };

async function login(credentials) {
  const response = await request(app).post('/api/auth/login').send(credentials);
  assert.equal(response.status, 200, JSON.stringify(response.body));
  return response.body.data.token;
}

function auth(token) {
  return { Authorization: `Bearer ${token}` };
}

test('health endpoints respond', async () => {
  const health = await request(app).get('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.body.data.status, 'ok');

  const db = await request(app).get('/api/health/db');
  assert.equal(db.status, 200);
  assert.equal(db.body.data.database, 'busgo_db');
});

test('login rejects wrong password and accepts seeded accounts', async () => {
  const bad = await request(app)
    .post('/api/auth/login')
    .send({ email: ADMIN.email, password: 'wrong-password' });
  assert.equal(bad.status, 401);

  const token = await login(ADMIN);
  assert.ok(token.length > 20);
});

test('protected endpoints require authentication', async () => {
  const response = await request(app).get('/api/bookings');
  assert.equal(response.status, 401);
});

test('bootstrap returns the complete frontend dataset', async () => {
  const token = await login(ADMIN);
  const response = await request(app).get('/api/bootstrap').set(auth(token));

  assert.equal(response.status, 200, JSON.stringify(response.body));
  const data = response.body.data;
  assert.equal(data.user.role, 'Admin');
  assert.ok(data.buses.length >= 10);
  assert.ok(data.routes.length >= 10);
  assert.ok(data.schedules.length >= 20);
  assert.ok(data.bookings.length >= 15);
  assert.ok(data.payments.length >= 15);
  assert.ok(data.refunds.length >= 1);
  assert.ok(data.waitingList.length >= 1);

  const bus = data.buses[0];
  assert.match(bus.id, /^BUS-\d+$/);
  assert.ok(Array.isArray(bus.amenities));
  assert.ok(data.seatOccupancy && typeof data.seatOccupancy === 'object');
  assert.ok(Object.keys(data.seatOccupancy).length > 0);

  const booking = data.bookings.find((item) => item.status === 'Confirmed');
  assert.ok(booking);
  assert.match(booking.id, /^BK-\d+$/);
  assert.match(booking.pnr, /^BG\d+$/);
  assert.ok(Array.isArray(booking.passengers));
});

test('customer bootstrap exposes full seat occupancy without other users records', async () => {
  const adminToken = await login(ADMIN);
  const adminData = (
    await request(app).get('/api/bootstrap').set(auth(adminToken))
  ).body.data;

  const customerToken = await login(CUSTOMER);
  const customerResponse = await request(app)
    .get('/api/bootstrap')
    .set(auth(customerToken));
  assert.equal(customerResponse.status, 200, JSON.stringify(customerResponse.body));
  const customerData = customerResponse.body.data;

  assert.ok(customerData.bookings.every((b) => b.userId === customerData.user.id));

  const schedule = adminData.schedules.find((item) => item.id === 'SCH-01');
  assert.ok(schedule);
  const adminSeats = adminData.seatOccupancy[schedule.id] ?? [];
  const customerSeats = customerData.seatOccupancy[schedule.id] ?? [];
  assert.deepEqual(customerSeats, adminSeats);

  const seatsApi = await request(app).get(`/api/schedules/${schedule.id}/seats`);
  assert.equal(seatsApi.status, 200);
  assert.deepEqual(customerSeats, seatsApi.body.data.bookedSeatNumbers);
});

test('sold-out trip reports full occupancy and an ordered waiting queue', async () => {
  const adminToken = await login(ADMIN);
  const customerToken = await login(CUSTOMER);

  const soldOut = await request(app).get('/api/schedules/SCH-04/seats');
  assert.equal(soldOut.status, 200);
  assert.equal(soldOut.body.data.availableSeats, 0);
  assert.equal(soldOut.body.data.bookedSeats, 32);

  // The seeded waiting rows may already have been promoted by a legitimate
  // cancellation, so build the queue fixtures this test needs through the
  // real waiting-list API instead of assuming the seed state is untouched.
  const createdBookingIds = [];
  for (const [index, name] of ['TC Queue One', 'TC Queue Two'].entries()) {
    const response = await request(app)
      .post('/api/bookings')
      .set(auth(customerToken))
      .send({
        scheduleId: 'SCH-04',
        selectedSeats: [],
        paymentMethod: 'UPI',
        isWaitingList: true,
        passengers: [
          {
            fullName: name,
            age: 30 + index,
            gender: index === 0 ? 'Male' : 'Female',
            email: `tc.queue.${index}@example.com`,
            phone: `+91 90000 0200${index}`,
          },
        ],
      });
    assert.equal(response.status, 201, JSON.stringify(response.body));
    createdBookingIds.push(response.body.data.booking.id);
  }

  try {
    const seats = await request(app).get('/api/schedules/SCH-04/seats');
    assert.equal(seats.status, 200);
    assert.equal(seats.body.data.availableSeats, 0);
    assert.equal(seats.body.data.bookedSeats, 32);
    assert.ok(seats.body.data.waitingCount >= 2);

    // The admin queue view contains every status; the ordered FIFO queue is
    // the subset that is still Waiting.
    const queue = await request(app)
      .get('/api/waiting-list?scheduleId=SCH-04&status=Waiting')
      .set(auth(adminToken));
    assert.equal(queue.status, 200);
    assert.ok(queue.body.data.length >= 2);
    const positions = queue.body.data.map((entry) => entry.position);
    assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
  } finally {
    // Cancel only the fixtures created above, through the normal API.
    // Seeded and user-created rows are left untouched.
    for (const bookingId of createdBookingIds) {
      await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set(auth(customerToken))
        .send({});
    }
  }
});

test('schedule filtering matches the default UI search', async () => {
  const response = await request(app)
    .get('/api/schedules?source=Kolkata&destination=Durgapur&date=2026-12-25');
  assert.equal(response.status, 200);
  assert.ok(response.body.data.length >= 4);
  for (const schedule of response.body.data) {
    assert.equal(schedule.journeyDate, '2026-12-25');
    assert.match(schedule.departureTime, /^\d{2}:\d{2} (AM|PM)$/);
  }
});

test('booking lifecycle: create, conflict, cancel and release seats', async () => {
  const token = await login(CUSTOMER);

  const seatsResponse = await request(app).get('/api/schedules/SCH-05/seats');
  assert.equal(seatsResponse.status, 200);
  const freeSeats = seatsResponse.body.data.allSeats.filter(
    (seat) => !seatsResponse.body.data.bookedSeatNumbers.includes(seat)
  );
  assert.ok(freeSeats.length >= 2);
  const chosen = freeSeats.slice(0, 2);

  const payload = {
    scheduleId: 'SCH-05',
    selectedSeats: chosen,
    paymentMethod: 'UPI',
    isWaitingList: false,
    passengers: [
      {
        fullName: 'API Test Passenger',
        age: 30,
        gender: 'Male',
        email: 'api.test@example.com',
        phone: '+91 90000 00001',
      },
      {
        fullName: 'API Test Companion',
        age: 28,
        gender: 'Female',
        email: 'api.test2@example.com',
        phone: '+91 90000 00002',
      },
    ],
  };

  const created = await request(app)
    .post('/api/bookings')
    .set(auth(token))
    .send(payload);

  assert.equal(created.status, 201, JSON.stringify(created.body));
  const booking = created.body.data.booking;
  assert.equal(booking.status, 'Confirmed');
  assert.equal(booking.paymentStatus, 'Paid');
  assert.deepEqual(booking.seatNumbers, chosen);
  assert.equal(booking.totalFare, 450 * 2);

  const duplicate = await request(app)
    .post('/api/bookings')
    .set(auth(token))
    .send({ ...payload, passengers: [payload.passengers[0]] , selectedSeats: [chosen[0]] });
  assert.equal(duplicate.status, 409);

  const quote = await request(app)
    .get('/api/bookings/refund-quote?originalFare=900&hoursBeforeDeparture=30')
    .set(auth(token));
  assert.equal(quote.status, 200);
  assert.equal(quote.body.data.refundPercentage, 90);
  assert.equal(quote.body.data.refundAmount, 810);

  const cancelled = await request(app)
    .post(`/api/bookings/${booking.id}/cancel`)
    .set(auth(token))
    .send({});
  assert.equal(cancelled.status, 200, JSON.stringify(cancelled.body));
  assert.equal(cancelled.body.data.booking.status, 'Cancelled');
  assert.equal(cancelled.body.data.booking.paymentStatus, 'Refunded');
  assert.match(cancelled.body.data.refund.id, /^REF-\d+$/);

  const after = await request(app).get('/api/schedules/SCH-05/seats');
  for (const seat of chosen) {
    assert.ok(!after.body.data.bookedSeatNumbers.includes(seat));
  }
});

test('booking validation returns 422 with field details', async () => {
  const token = await login(CUSTOMER);
  const response = await request(app)
    .post('/api/bookings')
    .set(auth(token))
    .send({ scheduleId: 'SCH-05', passengers: [], paymentMethod: 'Bitcoin' });
  assert.equal(response.status, 422);
  assert.ok(Array.isArray(response.body.error.details));
});

test('customers cannot promote waiting entries or open admin reports', async () => {
  const token = await login(CUSTOMER);

  const promote = await request(app)
    .post('/api/waiting-list/WL-2001/promote')
    .set(auth(token));
  assert.equal(promote.status, 403);

  const report = await request(app).get('/api/admin/stats').set(auth(token));
  assert.equal(report.status, 403);
});

test('admin can read stats, reports and export', async () => {
  const token = await login(ADMIN);

  const stats = await request(app).get('/api/admin/stats').set(auth(token));
  assert.equal(stats.status, 200);
  assert.ok(stats.body.data.users >= 10);
  assert.ok(stats.body.data.grossRevenue > 0);

  const report = await request(app)
    .get('/api/admin/reports?startDate=2026-11-01&endDate=2026-12-31')
    .set(auth(token));
  assert.equal(report.status, 200);
  assert.ok(report.body.data.daily.length > 0);
  assert.ok(report.body.data.routes.length > 0);
  assert.ok(report.body.data.routeOccupancy.length > 0);
  assert.ok(report.body.data.monthly.length > 0);
  assert.ok(report.body.data.busiestStations.length > 0);
  assert.equal(typeof report.body.data.summary.avgOccupancy, 'number');
  assert.equal(typeof report.body.data.summary.overallCancelRate, 'number');

  const exported = await request(app).get('/api/admin/export').set(auth(token));
  assert.equal(exported.status, 200);
  assert.ok(exported.body.data.bookings.length >= 15);
});

test('promotion is refused while the trip has no free seat', async () => {
  const token = await login(ADMIN);
  const response = await request(app)
    .post('/api/waiting-list/WL-2001/promote')
    .set(auth(token));
  assert.equal(response.status, 409);
});

test.after(async () => {
  await closePool();
});
