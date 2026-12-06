/** Same A-D, 4-per-row layout that the frontend renders. */
export function generateSeatNumbers(totalSeats) {
  const columns = ['A', 'B', 'C', 'D'];
  const seats = [];
  const rows = Math.ceil(Number(totalSeats) / 4);
  for (let row = 1; row <= rows; row += 1) {
    for (const column of columns) {
      if (seats.length < Number(totalSeats)) seats.push(`${row}${column}`);
    }
  }
  return seats;
}

export function isValidSeat(totalSeats, seatNumber) {
  return generateSeatNumbers(totalSeats).includes(String(seatNumber).toUpperCase());
}

export function normalizeSeatList(seats) {
  if (!Array.isArray(seats)) return [];
  const seen = new Set();
  const output = [];
  for (const value of seats) {
    const seat = String(value ?? '').trim().toUpperCase();
    if (!seat || seen.has(seat)) continue;
    seen.add(seat);
    output.push(seat);
  }
  return output;
}
