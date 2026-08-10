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

function dateRange(startDate: string, endDate: string) {
  const start = new Date(`${startDate}T00:00:00Z`); const end = new Date(`${endDate}T00:00:00Z`);
  const days = Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
  if (!Number.isInteger(days) || days < 1 || days > 31) throw new Error('Trip dates must span between 1 and 31 days.');
  return { start, days };
}

function cleanText(value: unknown, fallback = '') { return typeof value === 'string' ? value.trim() : fallback; }
function normalizedName(value: string) { return value.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); }

export async function calculateBudgetBreakdown(
  budgetTier: string,
  days: number,
  travelers: number,
  currencyCode: string,
  startingLocation: Coordinates | null,
  destination: Coordinates,
) {
  const tierRates: Record<string, { accommodation: number; food: number; local: number; activities: number; misc: number; intercity: number }> = {
    budget: { accommodation: 25, food: 18, local: 8, activities: 8, misc: 6, intercity: 0.75 },
    moderate: { accommodation: 65, food: 45, local: 18, activities: 22, misc: 14, intercity: 1 },
    luxury: { accommodation: 180, food: 110, local: 45, activities: 55, misc: 35, intercity: 1.35 },
    ultra_luxury: { accommodation: 450, food: 250, local: 100, activities: 140, misc: 80, intercity: 2 },
  };
  const rate = tierRates[budgetTier] || tierRates.moderate;
  const destinationMultiplier = destinationCostMultiplier(destination.country);
  const distanceKm = startingLocation
    ? getDistanceKm(startingLocation.latitude, startingLocation.longitude, destination.latitude, destination.longitude)
    : 0;

  // All estimates are calculated in USD first. The selected currency is applied once below.
  const travelToDestinationUsd = (20 + Math.min(1800, distanceKm * 0.09)) * rate.intercity * travelers;
  const accommodationUsd = rate.accommodation * destinationMultiplier * days * travelers;
  const foodUsd = rate.food * destinationMultiplier * days * travelers;
  const localTransportationUsd = rate.local * destinationMultiplier * days * travelers;
  const activitiesUsd = rate.activities * destinationMultiplier * days * travelers;
  const miscellaneousUsd = rate.misc * destinationMultiplier * days * travelers;

  const { rate: exchangeRate, symbol, code } = await getRateForCurrency(currencyCode);
  const convert = (amount: number) => Math.round(amount * exchangeRate);
  const travelToDestination = convert(travelToDestinationUsd);
  const accommodation = convert(accommodationUsd);
  const food = convert(foodUsd);
  const localTransportation = convert(localTransportationUsd);
  const activities = convert(activitiesUsd);
  const miscellaneous = convert(miscellaneousUsd);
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

function destinationCostMultiplier(country?: string) {
  const normalized = (country || '').toLowerCase();
  if (/india|bangladesh|pakistan|nepal|sri lanka|vietnam|indonesia|cambodia/.test(normalized)) return 0.55;
  if (/japan|singapore|switzerland|norway|denmark|iceland/.test(normalized)) return 1.15;
  if (/france|united kingdom|germany|italy|spain|australia|canada/.test(normalized)) return 1.05;
  if (/united arab emirates|qatar|saudi arabia/.test(normalized)) return 1.2;
  if (/united states/.test(normalized)) return 1.1;
  return 0.9;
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
        estimated_cost: typeof activity.estimated_cost === 'number' && activity.estimated_cost >= 0 ? activity.estimated_cost : 0,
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

export async function swapActivityWithGemini(destination: string, currentPlaceName: string, category: string, excludedPlaceNames: string[] = []) {
  const destCoords = await geocode(destination, destination);
  const prompt = `Recommend one specific real ${category} place in ${destination} that is not any of: ${[currentPlaceName, ...excludedPlaceNames].join('; ')}. Return JSON only: {"place_name":"...","description":"...","estimated_cost":0,"estimated_duration_mins":60,"category":"${category}"}.`;
  const result = await requireModel().getGenerativeModel({ model: modelName, generationConfig: { responseMimeType: 'application/json' } }).generateContent(prompt);
  const raw = JSON.parse(result.response.text()) as RawActivity;
  const placeName = cleanText(raw.place_name);
  if (!placeName || new Set([currentPlaceName, ...excludedPlaceNames].map(normalizedName)).has(normalizedName(placeName))) throw new Error('The AI did not return a unique replacement. Please try again.');
  const location = await geocode(`${placeName}, ${destination}`, destination, destCoords);
  if (!location) {
    return {
      time_slot: 'Afternoon',
      order_index: 1,
      place_name: placeName,
      description: cleanText(raw.description, `Visit ${placeName}.`),
      address: destination,
      estimated_cost: typeof raw.estimated_cost === 'number' ? Math.max(0, raw.estimated_cost) : 0,
      estimated_duration_mins: typeof raw.estimated_duration_mins === 'number' ? Math.max(1, raw.estimated_duration_mins) : 60,
      category: categories.includes(raw.category as typeof categories[number]) ? raw.category : 'Sightseeing',
    };
  }
  return { time_slot: 'Afternoon', order_index: 1, place_name: placeName, description: cleanText(raw.description, `Visit ${placeName}.`), address: location.address || destination, latitude: location.latitude, longitude: location.longitude, estimated_cost: typeof raw.estimated_cost === 'number' ? Math.max(0, raw.estimated_cost) : 0, estimated_duration_mins: typeof raw.estimated_duration_mins === 'number' ? Math.max(1, raw.estimated_duration_mins) : 60, category: categories.includes(raw.category as typeof categories[number]) ? raw.category : 'Sightseeing' };
}


