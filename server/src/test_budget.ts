import dotenv from 'dotenv';
import { generateItineraryWithGemini, GenerateItineraryInput } from './services/geminiService.js';
import { formatCurrencyAmount } from './services/currencyService.js';

dotenv.config();

const testCases: GenerateItineraryInput[] = [
  {
    startingLocation: 'Hyderabad, India',
    destination: 'Dubai, UAE',
    startDate: '2026-09-01',
    endDate: '2026-09-08',
    companion: 'family',
    travelersCount: 4,
    currency: 'INR',
    budgetTier: 'moderate',
    interests: ['Sightseeing', 'Shopping'],
  },
  {
    startingLocation: 'Delhi, India',
    destination: 'Paris, France',
    startDate: '2026-10-10',
    endDate: '2026-10-14',
    companion: 'couple',
    travelersCount: 2,
    currency: 'USD',
    budgetTier: 'luxury',
    interests: ['Culture', 'Dining'],
  },
  {
    startingLocation: 'Mumbai, India',
    destination: 'Tokyo, Japan',
    startDate: '2026-11-01',
    endDate: '2026-11-10',
    companion: 'friends',
    travelersCount: 3,
    currency: 'JPY',
    budgetTier: 'moderate',
    interests: ['Culture', 'Photography'],
  },
  {
    startingLocation: 'Vijayawada, India',
    destination: 'Hyderabad, India',
    startDate: '2026-12-05',
    endDate: '2026-12-07',
    companion: 'solo',
    travelersCount: 1,
    currency: 'INR',
    budgetTier: 'budget',
    interests: ['Culinary & Street Food'],
  },
];

async function runBudgetTests() {
  console.log('=== STARTING DYNAMIC CURRENCY & BUDGET ESTIMATION TESTS ===\n');

  for (let i = 0; i < testCases.length; i += 1) {
    const input = testCases[i];
    console.log(`\n--------------------------------------------------`);
    console.log(`TEST ${i + 1}: ${input.destination} | ${input.startDate} to ${input.endDate} | Travelers: ${input.travelersCount} | Currency: ${input.currency}`);
    console.log(`--------------------------------------------------`);

    try {
      const trip = await generateItineraryWithGemini(input);
      const bd = trip.budget_breakdown;

      if (!bd) {
        console.error(`[FAIL] Budget breakdown missing for Test ${i + 1}`);
        continue;
      }

      console.log(`Title: ${trip.title}`);
      console.log(`Duration: ${trip.total_days} days`);
      console.log(`Travelers Count: ${trip.travelers_count}`);
      console.log(`Display Currency: ${bd.currency} (${bd.currency_symbol})`);
      console.log(`Exchange Rate relative to USD: ${bd.exchange_rate}`);
      console.log(`\n--- CATEGORY BREAKDOWN (${bd.currency}) ---`);
      console.log(`Accommodation:  ${formatCurrencyAmount(bd.accommodation, bd.currency, bd.currency_symbol)}`);
      console.log(`Food:           ${formatCurrencyAmount(bd.food, bd.currency, bd.currency_symbol)}`);
      console.log(`Transportation: ${formatCurrencyAmount(bd.transportation, bd.currency, bd.currency_symbol)}`);
      console.log(`Activities:     ${formatCurrencyAmount(bd.activities, bd.currency, bd.currency_symbol)}`);
      console.log(`Miscellaneous:  ${formatCurrencyAmount(bd.miscellaneous, bd.currency, bd.currency_symbol)}`);
      console.log(`-------------------------------------------`);
      console.log(`Estimated Total:${formatCurrencyAmount(bd.total, bd.currency, bd.currency_symbol)}`);
      console.log(`Per Traveler:   ${formatCurrencyAmount(bd.per_traveler, bd.currency, bd.currency_symbol)}`);
      console.log(`Per Day:        ${formatCurrencyAmount(bd.per_day, bd.currency, bd.currency_symbol)}`);
      console.log(`Per Traveler/Day:${formatCurrencyAmount(bd.per_traveler_per_day, bd.currency, bd.currency_symbol)}`);

      // Validation assertions
      const sumCategories = bd.accommodation + bd.food + bd.transportation + bd.activities + bd.miscellaneous;
      const totalMatch = Math.abs(sumCategories - bd.total) <= 1;
      const travelerMatch = Math.abs(Math.round(bd.total / trip.travelers_count) - bd.per_traveler) <= 1;
      const dayMatch = Math.abs(Math.round(bd.total / trip.total_days) - bd.per_day) <= 1;

      if (totalMatch && travelerMatch && dayMatch) {
        console.log(`\n[PASS] Test ${i + 1} succeeded all budget assertions!`);
      } else {
        console.error(`\n[FAIL] Test ${i + 1} assertion failed: Sum=${sumCategories}, Total=${bd.total}`);
      }
    } catch (err) {
      console.error(`[ERROR] Test ${i + 1} failed:`, err);
    }
  }

  console.log('\n=== ALL BUDGET TESTS COMPLETE ===');
}

runBudgetTests().catch(console.error);
