import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';
import { geocode, getDistanceKm, Coordinates } from './geocodingService.js';
import { getRateForCurrency } from './currencyService.js';

dotenv.config();
const apiKey = process.env.GEMINI_API_KEY;
const genAI = apiKey ? new GoogleGenerativeAI(apiKey) : null;
const modelName = process.env.GEMINI_MODEL || 'gemini-3.6-flash';
const categories = ['Dining', 'Sightseeing', 'Activity', 'Transport', 'Hotel', 'Culture'] as const;
const slots = ['Morning', 'Afternoon', 'Evening', 'Night'] as const;

export interface GenerateItineraryInput {
  startingLocation: string;
  destination: string;
  startDate: string;
  endDate: string;
  companion: string;
  travelersCount?: number;
  currency?: string;
  budgetTier: string;
  interests: string[];
  customPrompt?: string;
}

type RawActivity = { time_slot?: string; order_index?: number; place_name?: string; description?: string; address?: string; rating?: number; estimated_cost?: number; estimated_duration_mins?: number; category?: string };
type RawItinerary = { title?: string; days?: Array<{ title?: string; summary?: string; activities?: RawActivity[] }> };
type ActivityCategory = typeof categories[number];

function dateRange(startDate: string, endDate: string) {
  const start = new Date(`${startDate}T00:00:00Z`); const end = new Date(`${endDate}T00:00:00Z`);
  const days = Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
  if (!Number.isInteger(days) || days < 1 || days > 31) throw new Error('Trip dates must span between 1 and 31 days.');
  return { start, days };
}

function cleanText(value: unknown, fallback = '') { return typeof value === 'string' ? value.trim() : fallback; }
function normalizedName(value: string) { return value.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); }

async function deterministicActivityCost(category: string, budgetTier: string, currencyCode: string, destination: Coordinates) {
  const pricing = destinationPricing(destination);
  const tierMultiplier = { budget: 0.65, moderate: 1, luxury: 2, ultra_luxury: 3.6 }[budgetTier] || 1;
  const categoryShare: Record<ActivityCategory, number> = {
    Dining: 0.35,
    Sightseeing: 0.2,
    Activity: 0.45,
    Transport: 0.15,
    Hotel: 0,
    Culture: 0.2,
  };
  const amountInr = pricing.activities * tierMultiplier * (categoryShare[category as ActivityCategory] || 0.2);
  const { rate } = await getRateForCurrency(currencyCode);
  return Math.max(0, Math.round((amountInr / 83.5) * rate));
}

export async function calculateBudgetBreakdown(
  budgetTier: string,
  days: number,
  travelers: number,
  currencyCode: string,
  startingLocation: Coordinates | null,
  destination: Coordinates,
) {
  const tierMultipliers: Record<string, { accommodation: number; food: number; local: number; activities: number; misc: number; intercity: number }> = {
    budget: { accommodation: 0.7, food: 0.7, local: 0.8, activities: 0.65, misc: 0.65, intercity: 0.85 },
    moderate: { accommodation: 1, food: 1, local: 1, activities: 1, misc: 1, intercity: 1 },
    luxury: { accommodation: 2.1, food: 1.9, local: 1.8, activities: 2, misc: 2, intercity: 1.45 },
    ultra_luxury: { accommodation: 4.2, food: 3.5, local: 3.2, activities: 3.6, misc: 3.5, intercity: 2 },
  };
  const tier = tierMultipliers[budgetTier] || tierMultipliers.moderate;
  const pricing = destinationPricing(destination);
  const distanceKm = startingLocation
    ? getDistanceKm(startingLocation.latitude, startingLocation.longitude, destination.latitude, destination.longitude)
    : 0;

  // Accommodation is priced per shared room; daily expenses are priced per traveler.
  const rooms = Math.max(1, Math.ceil(travelers / 2));
  const travelToDestinationInr = (pricing.intercityBase + Math.min(1800, distanceKm * pricing.intercityPerKm)) * tier.intercity * travelers;
  const accommodationInr = pricing.accommodation * tier.accommodation * days * rooms;
  const foodInr = pricing.food * tier.food * days * travelers;
  const localTransportationInr = pricing.local * tier.local * days * travelers;
  const activitiesInr = pricing.activities * tier.activities * days * travelers;
  const miscellaneousInr = pricing.misc * tier.misc * days * travelers;

  const { rate: exchangeRate, symbol, code } = await getRateForCurrency(currencyCode);
  const { rate: inrRate } = await getRateForCurrency('INR');
  const convert = (amountInr: number) => Math.round((amountInr / inrRate) * exchangeRate);
  const travelToDestination = convert(travelToDestinationInr);
  const accommodation = convert(accommodationInr);
  const food = convert(foodInr);
  const localTransportation = convert(localTransportationInr);
  const activities = convert(activitiesInr);
  const miscellaneous = convert(miscellaneousInr);
  const transportation = travelToDestination + localTransportation;
  const total = travelToDestination + accommodation + food + localTransportation + activities + miscellaneous;

  const per_traveler = Math.round(total / travelers);
  const per_day = Math.round(total / days);
  const per_traveler_per_day = Math.round(total / (travelers * days));

  return {
    currency: code,
    currency_symbol: symbol,
    exchange_rate: exchangeRate,
    travel_to_destination: travelToDestination,
    accommodation,
    food,
    local_transportation: localTransportation,
    transportation,
    activities,
    miscellaneous,
    total,
    per_traveler,
    per_day,
    per_traveler_per_day,
  };
}

type DestinationPricing = { accommodation: number; food: number; local: number; activities: number; misc: number; intercityBase: number; intercityPerKm: number };

function destinationPricing(destination: Coordinates): DestinationPricing {
  const country = (destination.country || '').toLowerCase();
  const city = (destination.city || destination.address || '').toLowerCase();
  if (country.includes('india')) {
    const cityMultipliers: Record<string, number> = {
      hyderabad: 1,
      vijayawada: 0.85,
      bengaluru: 1.2,
      bangalore: 1.2,
      mumbai: 1.35,
      delhi: 1.1,
      kolkata: 0.9,
      chennai: 1,
      pune: 1.1,
      jaipur: 0.9,
      goa: 1.25,
    };
    const multiplier = Object.entries(cityMultipliers).find(([name]) => city.includes(name))?.[1] || 1;
    return {
      accommodation: 2500 * multiplier,
      food: 900 * multiplier,
      local: 350 * multiplier,
      activities: 500 * multiplier,
      misc: 250 * multiplier,
      intercityBase: 900 * multiplier,
      intercityPerKm: 1.5 * multiplier,
    };
  }

  // Non-Indian destinations retain a USD-based baseline, converted through INR for one consistent model.
  const destinationMultiplier = /japan|singapore|switzerland|norway|denmark|iceland/.test(country) ? 1.15
    : /france|united kingdom|germany|italy|spain|australia|canada/.test(country) ? 1.05
      : /united arab emirates|qatar|saudi arabia/.test(country) ? 1.2
        : /united states/.test(country) ? 1.1 : 0.9;
  return {
    accommodation: 65 * 83.5 * destinationMultiplier,
    food: 45 * 83.5 * destinationMultiplier,
    local: 18 * 83.5 * destinationMultiplier,
    activities: 22 * 83.5 * destinationMultiplier,
    misc: 14 * 83.5 * destinationMultiplier,
    intercityBase: 20 * 83.5 * destinationMultiplier,
    intercityPerKm: 0.09 * 83.5 * destinationMultiplier,
  };
}

async function normalizeItinerary(raw: RawItinerary, input: GenerateItineraryInput) {
  const { start, days } = dateRange(input.startDate, input.endDate);
  const destination = await geocode(input.destination, input.destination);
  if (!destination) throw new Error(`We could not find "${input.destination}". Enter a more specific city, region, or country.`);
  const startingLocation = await geocode(input.startingLocation, input.startingLocation);

  if (!Array.isArray(raw.days) || raw.days.length < days) throw new Error('The AI response did not contain all itinerary days. Please try again.');
  const seenNames = new Set<string>();
  const outputDays = [];
  const travelersCount = Math.max(1, typeof input.travelersCount === 'number' && !isNaN(input.travelersCount) ? Math.floor(input.travelersCount) : 1);
  const targetCurrency = input.currency?.trim() || 'USD';

  for (let dayIndex = 0; dayIndex < days; dayIndex += 1) {
    const source = raw.days[dayIndex] || {};
    const activities = Array.isArray(source.activities) ? source.activities : [];
    const outputActivities = [];

    for (const activity of activities) {
      const placeName = cleanText(activity.place_name);
      const normName = normalizedName(placeName);
      if (!placeName || seenNames.has(normName) || outputActivities.length >= 4) continue;

      // Destination-aware geocoding with spatial validation; missing coords must not block itinerary generation.
      const location = await geocode(`${placeName}, ${input.destination}`, input.destination, destination);

      seenNames.add(normName);

      outputActivities.push({
        time_slot: slots.includes(activity.time_slot as typeof slots[number])
          ? activity.time_slot
          : slots[outputActivities.length] || 'Afternoon',
        order_index: outputActivities.length + 1,
        place_name: placeName,
        description: cleanText(activity.description, `Visit ${placeName}.`),
        address: location?.address || cleanText(activity.address, input.destination),
        latitude: location?.latitude,
        longitude: location?.longitude,
        rating: typeof activity.rating === 'number' ? Math.min(5, Math.max(0, activity.rating)) : undefined,
        estimated_cost: 0,
        estimated_duration_mins: typeof activity.estimated_duration_mins === 'number' && activity.estimated_duration_mins > 0 ? activity.estimated_duration_mins : 60,
        category: categories.includes(activity.category as typeof categories[number]) ? activity.category : 'Sightseeing',
      });
    }

    if (outputActivities.length < 2) {
      throw new Error(`The AI returned too few unique places for day ${dayIndex + 1}. Please try again.`);
    }

    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + dayIndex);
    outputDays.push({
      day_number: dayIndex + 1,
      date: date.toISOString().slice(0, 10),
      title: cleanText(source.title, `Day ${dayIndex + 1}`),
      summary: cleanText(source.summary),
      activities: outputActivities,
    });
  }

  const budgetBreakdown = await calculateBudgetBreakdown(
    input.budgetTier,
    days,
    travelersCount,
    targetCurrency,
    startingLocation,
    destination,
  );

  for (const day of outputDays) {
    for (const activity of day.activities) {
      activity.estimated_cost = await deterministicActivityCost(activity.category || 'Sightseeing', input.budgetTier, budgetBreakdown.currency, destination);
    }
  }

  return {
    title: cleanText(raw.title, `${days}-Day Trip to ${input.destination}`),
    starting_location: input.startingLocation,
    destination: input.destination,
    destination_lat: destination.latitude,
    destination_lng: destination.longitude,
    start_date: input.startDate,
    end_date: input.endDate,
    total_days: days,
    companion: input.companion,
    travelers_count: travelersCount,
    currency: budgetBreakdown.currency,
    budget_tier: input.budgetTier,
    interests: input.interests,
    total_estimated_cost: budgetBreakdown.total,
    budget_breakdown: budgetBreakdown,
    status: 'planned',
    is_public: false,
    days: outputDays,
  };
}

function requireModel() { if (!genAI) throw new Error('The itinerary service is not configured. Set GEMINI_API_KEY on the server.'); return genAI; }

export async function generateItineraryWithGemini(input: GenerateItineraryInput) {
  const { days } = dateRange(input.startDate, input.endDate);
  const travelers = Math.max(1, typeof input.travelersCount === 'number' ? Math.floor(input.travelersCount) : 1);
  const prompt = `Create a ${days}-day itinerary for ${input.destination}. Travelers: ${travelers} (${input.companion}). Budget: ${input.budgetTier}. Currency: ${input.currency || 'USD'}. Interests: ${input.interests.join(', ')}. ${input.customPrompt || ''}\nReturn JSON only: {"title":"...","days":[{"title":"...","summary":"...","activities":[{"time_slot":"Morning|Afternoon|Evening|Night","place_name":"specific real place in ${input.destination}","description":"...","estimated_cost":0,"estimated_duration_mins":60,"category":"Dining|Sightseeing|Activity|Transport|Hotel|Culture"}]}]}. Every activity name must be a real, distinct place strictly within ${input.destination}; do not reuse a place anywhere in the trip. Include 3 or 4 activities per day.`;
  const result = await requireModel().getGenerativeModel({ model: modelName, generationConfig: { responseMimeType: 'application/json' } }).generateContent(prompt);
  return normalizeItinerary(JSON.parse(result.response.text()) as RawItinerary, input);
}

export async function swapActivityWithGemini(destination: string, currentPlaceName: string, category: string, excludedPlaceNames: string[] = [], currencyCode = 'USD', budgetTier = 'moderate') {
  const destCoords = await geocode(destination, destination);
  const prompt = `Recommend one specific real ${category} place in ${destination} that is not any of: ${[currentPlaceName, ...excludedPlaceNames].join('; ')}. Return JSON only: {"place_name":"...","description":"...","estimated_cost":0,"estimated_duration_mins":60,"category":"${category}"}.`;
  const result = await requireModel().getGenerativeModel({ model: modelName, generationConfig: { responseMimeType: 'application/json' } }).generateContent(prompt);
  const raw = JSON.parse(result.response.text()) as RawActivity;
  const placeName = cleanText(raw.place_name);
  if (!placeName || new Set([currentPlaceName, ...excludedPlaceNames].map(normalizedName)).has(normalizedName(placeName))) throw new Error('The AI did not return a unique replacement. Please try again.');
  const location = await geocode(`${placeName}, ${destination}`, destination, destCoords);
  const estimatedCost = await deterministicActivityCost(category, budgetTier, currencyCode, destCoords || { latitude: 0, longitude: 0, country: '' });
  if (!location) {
    return {
      time_slot: 'Afternoon',
      order_index: 1,
      place_name: placeName,
      description: cleanText(raw.description, `Visit ${placeName}.`),
      address: destination,
      estimated_cost: estimatedCost,
      estimated_duration_mins: typeof raw.estimated_duration_mins === 'number' ? Math.max(1, raw.estimated_duration_mins) : 60,
      category: categories.includes(raw.category as typeof categories[number]) ? raw.category : 'Sightseeing',
    };
  }
  return { time_slot: 'Afternoon', order_index: 1, place_name: placeName, description: cleanText(raw.description, `Visit ${placeName}.`), address: location.address || destination, latitude: location.latitude, longitude: location.longitude, estimated_cost: estimatedCost, estimated_duration_mins: typeof raw.estimated_duration_mins === 'number' ? Math.max(1, raw.estimated_duration_mins) : 60, category: categories.includes(raw.category as typeof categories[number]) ? raw.category : 'Sightseeing' };
}


