import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { closePool } from '../src/config/database.js';

const app = createApp();

async function login(email) {
  const response = await request(app)
    .post('/api/auth/login')
    .send({ email, password: 'Passw0rd!' });
  assert.equal(response.status, 200, JSON.stringify(response.body));
  return response.body.data.token;
}

function passenger(index) {
  return {
    fullName: `Race Passenger ${index}`,
    age: 25 + index,
    gender: index % 2 === 0 ? 'Male' : 'Female',
    email: `race${index}@example.com`,
    phone: `+91 90000 0100${index}`,
  };
}

test('concurrent requests for the same seat yield exactly one booking', async () => {
  const tokenA = await login('ritwik.sen@gmail.com');
  const tokenB = await login('arnab.bose@yahoo.in');

  const seats = await request(app).get('/api/schedules/SCH-06/seats');
  assert.equal(seats.status, 200);
  const freeSeats = seats.body.data.allSeats.filter(
    (seat) => !seats.body.data.bookedSeatNumbers.includes(seat)
  );
  assert.ok(freeSeats.length >= 1, 'SCH-06 must have a free seat for this test');
  const seat = freeSeats[0];

  const makePayload = (index) => ({
    scheduleId: 'SCH-06',
    selectedSeats: [seat],
    paymentMethod: 'UPI',
    isWaitingList: false,
    passengers: [passenger(index)],
  });

  const [first, second] = await Promise.all([
    request(app).post('/api/bookings').set({ Authorization: `Bearer ${tokenA}` }).send(makePayload(1)),
    request(app).post('/api/bookings').set({ Authorization: `Bearer ${tokenB}` }).send(makePayload(2)),
  ]);

  const statuses = [first.status, second.status].sort();
  assert.deepEqual(statuses, [201, 409], `received ${statuses.join(', ')}`);

  const winner = first.status === 201 ? first : second;
  const winnerToken = first.status === 201 ? tokenA : tokenB;

  const cancel = await request(app)
    .post(`/api/bookings/${winner.body.data.booking.id}/cancel`)
    .set({ Authorization: `Bearer ${winnerToken}` })
    .send({});
  assert.equal(cancel.status, 200);
});

test.after(async () => {
  await closePool();
});
