import { buildDepartureDate } from './time.js';

/**
 * Demo refund policy shared with the React UI:
 *   > 24 h  -> 90%
 *   12-24 h -> 75%
 *   4-12 h  -> 50%
 *   < 4 h   -> 0%
 */
export function calculateRefund({
  journeyDate,
  departureTime,
  originalFare,
  cancelDate = new Date(),
}) {
  const departure = buildDepartureDate(journeyDate, departureTime);
  const diffMs = departure.getTime() - cancelDate.getTime();
  const hoursBeforeDeparture = Math.max(
    0,
    Math.round((diffMs / (1000 * 60 * 60)) * 10) / 10
  );

  let refundPercentage = 0;
  let tierLabel = 'Less than 4 hrs before departure (0%)';

  if (hoursBeforeDeparture > 24) {
    refundPercentage = 90;
    tierLabel = 'More than 24 hrs before departure (90%)';
  } else if (hoursBeforeDeparture >= 12) {
    refundPercentage = 75;
    tierLabel = 'Between 12 and 24 hrs before departure (75%)';
  } else if (hoursBeforeDeparture >= 4) {
    refundPercentage = 50;
    tierLabel = 'Between 4 and 12 hrs before departure (50%)';
  }

  const refundAmount = Math.round((Number(originalFare) * refundPercentage) / 100);

  return {
    hoursBeforeDeparture,
    refundPercentage,
    refundAmount,
    tierLabel,
  };
}

export function refundQuoteByHours(originalFare, hoursBeforeDeparture) {
  const hours = Math.max(0, Number(hoursBeforeDeparture) || 0);
  let refundPercentage = 0;
  let tierLabel = 'Less than 4 hrs before departure (0%)';

  if (hours > 24) {
    refundPercentage = 90;
    tierLabel = 'More than 24 hrs before departure (90%)';
  } else if (hours >= 12) {
    refundPercentage = 75;
    tierLabel = 'Between 12 and 24 hrs before departure (75%)';
  } else if (hours >= 4) {
    refundPercentage = 50;
    tierLabel = 'Between 4 and 12 hrs before departure (50%)';
  }

  return {
    hoursBeforeDeparture: Math.round(hours * 10) / 10,
    refundPercentage,
    refundAmount: Math.round((Number(originalFare) * refundPercentage) / 100),
    tierLabel,
  };
}
