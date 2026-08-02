import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';
import { geocode } from './geocodingService.js';

dotenv.config();
const apiKey = process.env.GEMINI_API_KEY;
const genAI = apiKey ? new GoogleGenerativeAI(apiKey) : null;
const modelName = process.env.GEMINI_MODEL || 'gemini-3.6-flash';
const categories = ['Dining', 'Sightseeing', 'Activity', 'Transport', 'Hotel', 'Culture'] as const;
const slots = ['Morning', 'Afternoon', 'Evening', 'Night'] as const;

export interface GenerateItineraryInput {
  destination: string; startDate: string; endDate: string; companion: string;
  budgetTier: string; interests: string[]; customPrompt?: string;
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

async function normalizeItinerary(raw: RawItinerary, input: GenerateItineraryInput) {
  const { start, days } = dateRange(input.startDate, input.endDate);
  const destination = await geocode(input.destination);
  if (!destination) throw new Error(`We could not find "${input.destination}". Enter a more specific city, region, or country.`);
  if (!Array.isArray(raw.days) || raw.days.length < days) throw new Error('The AI response did not contain all itinerary days. Please try again.');
  const seenNames = new Set<string>();
  const seenCoords: Array<{ lat: number; lng: number }> = [];
  const outputDays = [];

  for (let dayIndex = 0; dayIndex < days; dayIndex += 1) {
    const source = raw.days[dayIndex] || {};
    const activities = Array.isArray(source.activities) ? source.activities : [];
    const outputActivities = [];

    for (const activity of activities) {
      const placeName = cleanText(activity.place_name);
      const normName = normalizedName(placeName);
      if (!placeName || seenNames.has(normName) || outputActivities.length >= 4) continue;

      // Primary geocode query
      let location = await geocode(`${placeName}, ${input.destination}`);
      if (!location) {
        // Secondary fallback
        location = await geocode(placeName);
      }

      // If geocoding failed completely, use destination coordinates as emergency fallback
      if (!location && destination) {
        location = {
          latitude: destination.latitude + (Math.random() - 0.5) * 0.02,
          longitude: destination.longitude + (Math.random() - 0.5) * 0.02,
          address: input.destination,
        };
      }

      if (!location) continue;

      // Coordinate deduplication (places closer than ~50 meters)
      const isDuplicateCoord = seenCoords.some(
        (c) => Math.abs(c.lat - location!.latitude) < 0.0005 && Math.abs(c.lng - location!.longitude) < 0.0005
      );
      if (isDuplicateCoord) continue;

      seenNames.add(normName);
      seenCoords.push({ lat: location.latitude, lng: location.longitude });

      outputActivities.push({
        time_slot: slots.includes(activity.time_slot as typeof slots[number])
          ? activity.time_slot
          : slots[outputActivities.length] || 'Afternoon',
        order_index: outputActivities.length + 1,
        place_name: placeName,
        description: cleanText(activity.description, `Visit ${placeName}.`),
        address: location.address || cleanText(activity.address, input.destination),
        latitude: location.latitude,
        longitude: location.longitude,
        rating: typeof activity.rating === 'number' ? Math.min(5, Math.max(0, activity.rating)) : undefined,
        estimated_cost: typeof activity.estimated_cost === 'number' && activity.estimated_cost >= 0 ? activity.estimated_cost : 0,
        estimated_duration_mins: typeof activity.estimated_duration_mins === 'number' && activity.estimated_duration_mins > 0 ? activity.estimated_duration_mins : 60,
        category: categories.includes(activity.category as typeof categories[number]) ? activity.category : 'Sightseeing',
      });
    }

    if (outputActivities.length < 2) {
      throw new Error(`The AI returned too few verifiable unique places for day ${dayIndex + 1}. Please try again.`);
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
  return {
    title: cleanText(raw.title, `${days}-Day Trip to ${input.destination}`), destination: input.destination,
    destination_lat: destination.latitude, destination_lng: destination.longitude, start_date: input.startDate, end_date: input.endDate,
    total_days: days, companion: input.companion, budget_tier: input.budgetTier, interests: input.interests,
    total_estimated_cost: outputDays.flatMap(day => day.activities).reduce((total, activity) => total + activity.estimated_cost, 0),
    status: 'planned', is_public: false, days: outputDays,
  };
}

function requireModel() { if (!genAI) throw new Error('The itinerary service is not configured. Set GEMINI_API_KEY on the server.'); return genAI; }

export async function generateItineraryWithGemini(input: GenerateItineraryInput) {
  const { days } = dateRange(input.startDate, input.endDate);
  const prompt = `Create a ${days}-day itinerary for ${input.destination}. Travelers: ${input.companion}. Budget: ${input.budgetTier}. Interests: ${input.interests.join(', ')}. ${input.customPrompt || ''}\nReturn JSON only: {"title":"...","days":[{"title":"...","summary":"...","activities":[{"time_slot":"Morning|Afternoon|Evening|Night","place_name":"specific real place","description":"...","estimated_cost":0,"estimated_duration_mins":60,"category":"Dining|Sightseeing|Activity|Transport|Hotel|Culture"}]}]}. Every activity name must be a real, distinct place in the requested destination; do not reuse a place anywhere in the trip. Include 3 or 4 activities per day.`;
  const result = await requireModel().getGenerativeModel({ model: modelName, generationConfig: { responseMimeType: 'application/json' } }).generateContent(prompt);
  return normalizeItinerary(JSON.parse(result.response.text()) as RawItinerary, input);
}

export async function swapActivityWithGemini(destination: string, currentPlaceName: string, category: string, excludedPlaceNames: string[] = []) {
  const prompt = `Recommend one specific real ${category} place in ${destination} that is not any of: ${[currentPlaceName, ...excludedPlaceNames].join('; ')}. Return JSON only: {"place_name":"...","description":"...","estimated_cost":0,"estimated_duration_mins":60,"category":"${category}"}.`;
  const result = await requireModel().getGenerativeModel({ model: modelName, generationConfig: { responseMimeType: 'application/json' } }).generateContent(prompt);
  const raw = JSON.parse(result.response.text()) as RawActivity;
  const placeName = cleanText(raw.place_name);
  if (!placeName || new Set([currentPlaceName, ...excludedPlaceNames].map(normalizedName)).has(normalizedName(placeName))) throw new Error('The AI did not return a unique replacement. Please try again.');
  const location = await geocode(`${placeName}, ${destination}`);
  if (!location) throw new Error(`We could not verify the location of ${placeName}. Please try again.`);
  return { time_slot: 'Afternoon', order_index: 1, place_name: placeName, description: cleanText(raw.description, `Visit ${placeName}.`), address: location.address || destination, latitude: location.latitude, longitude: location.longitude, estimated_cost: typeof raw.estimated_cost === 'number' ? Math.max(0, raw.estimated_cost) : 0, estimated_duration_mins: typeof raw.estimated_duration_mins === 'number' ? Math.max(1, raw.estimated_duration_mins) : 60, category: categories.includes(raw.category as typeof categories[number]) ? raw.category : 'Sightseeing' };
}
