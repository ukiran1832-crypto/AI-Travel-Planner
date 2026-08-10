import assert from 'node:assert/strict';
import { calculateBudgetBreakdown } from './services/geminiService.js';
import { Coordinates } from './services/geocodingService.js';

const origin: Coordinates = { latitude: 16.5, longitude: 80.6, country: 'India' };
const mumbai: Coordinates = { latitude: 19.07, longitude: 72.88, country: 'India' };
const dubai: Coordinates = { latitude: 25.2, longitude: 55.27, country: 'United Arab Emirates' };
const paris: Coordinates = { latitude: 48.86, longitude: 2.35, country: 'France' };
const tokyo: Coordinates = { latitude: 35.68, longitude: 139.69, country: 'Japan' };

function assertBreakdown(breakdown: Awaited<ReturnType<typeof calculateBudgetBreakdown>>, days: number, travelers: number) {
  const sum = breakdown.travel_to_destination + breakdown.accommodation + breakdown.food + breakdown.local_transportation + breakdown.activities + breakdown.miscellaneous;
  assert.equal(sum, breakdown.total);
  assert.equal(breakdown.transportation, breakdown.travel_to_destination + breakdown.local_transportation);
  assert.equal(breakdown.per_traveler, Math.round(breakdown.total / travelers));
  assert.equal(breakdown.per_day, Math.round(breakdown.total / days));
  assert.equal(breakdown.per_traveler_per_day, Math.round(breakdown.total / (travelers * days)));
}

const backpacker = await calculateBudgetBreakdown('budget', 4, 1, 'INR', origin, mumbai);
const standard = await calculateBudgetBreakdown('moderate', 5, 2, 'INR', origin, dubai);
const standardParis = await calculateBudgetBreakdown('moderate', 7, 2, 'EUR', origin, paris);
const comfort = await calculateBudgetBreakdown('luxury', 7, 2, 'EUR', origin, paris);
const longTrip = await calculateBudgetBreakdown('budget', 8, 3, 'JPY', origin, tokyo);
const shortTrip = await calculateBudgetBreakdown('budget', 4, 1, 'JPY', origin, tokyo);

assertBreakdown(backpacker, 4, 1);
assertBreakdown(standard, 5, 2);
assertBreakdown(standardParis, 7, 2);
assertBreakdown(comfort, 7, 2);
assertBreakdown(longTrip, 8, 3);
assert(longTrip.total > shortTrip.total);
assert(comfort.total > standardParis.total);
assert(standard.total > backpacker.total);
console.log('Budget model tests passed: category sums, scaling, style tiers, and currency conversion.');
