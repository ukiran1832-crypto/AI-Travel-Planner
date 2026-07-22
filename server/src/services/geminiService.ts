import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';

dotenv.config();

const apiKey = process.env.GEMINI_API_KEY || '';
const genAI = apiKey ? new GoogleGenerativeAI(apiKey) : null;

export interface GenerateItineraryInput {
  destination: string;
  startDate: string;
  endDate: string;
  companion: string;
  budgetTier: string;
  interests: string[];
  customPrompt?: string;
}

export const generateItineraryWithGemini = async (input: GenerateItineraryInput) => {
  const { destination, startDate, endDate, companion, budgetTier, interests, customPrompt } = input;

  // Calculate total days
  const start = new Date(startDate);
  const end = new Date(endDate);
  const totalDays = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 3600 * 24)) + 1);

  // System Prompt for structured JSON response
  const prompt = `
You are a world-class travel guide and concierge API.
Generate a highly detailed, realistic, and tailored ${totalDays}-day travel itinerary for "${destination}".

Trip Parameters:
- Destination: ${destination}
- Dates: ${startDate} to ${endDate} (${totalDays} total days)
- Travelers: ${companion}
- Budget Tier: ${budgetTier}
- Special Interests: ${interests.join(', ')}
${customPrompt ? `- Custom Requests: ${customPrompt}` : ''}

CRITICAL RULES:
1. Provide realistic latitude and longitude coordinates for the destination city and for EVERY activity place.
2. For each day, include 3 to 4 distinct activities categorized by time_slot ('Morning', 'Afternoon', 'Evening', 'Night').
3. Categories must be one of: 'Dining', 'Sightseeing', 'Activity', 'Transport', 'Hotel', 'Culture'.
4. Provide estimated costs in USD numeric values.
5. Return strictly VALID JSON without markdown surrounding codeblocks if possible, adhering to this exact schema:

{
  "title": "Unforgettable ${totalDays}-Day ${destination} Adventure",
  "destination": "${destination}",
  "destination_lat": number,
  "destination_lng": number,
  "total_estimated_cost": number,
  "cover_image_url": "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&q=80&w=1200",
  "days": [
    {
      "day_number": 1,
      "date": "${startDate}",
      "title": "Day Title",
      "summary": "Brief summary of day focus",
      "activities": [
        {
          "time_slot": "Morning",
          "order_index": 1,
          "place_name": "Specific Real Place Name",
          "description": "Engaging 2-sentence description of what to do here.",
          "address": "Full real street address or district",
          "latitude": number,
          "longitude": number,
          "rating": 4.7,
          "estimated_cost": 25.00,
          "estimated_duration_mins": 90,
          "category": "Sightseeing"
        }
      ]
    }
  ]
}
`;

  if (!genAI) {
    console.warn('⚠️ GEMINI_API_KEY is not configured. Returning fallback mock itinerary.');
    return generateFallbackItinerary(input, totalDays);
  }

  try {
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.5-flash',
      generationConfig: {
        responseMimeType: 'application/json',
      },
    });

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    return JSON.parse(responseText);
  } catch (error: any) {
    console.error('❌ Gemini API Error:', error.message || error);
    return generateFallbackItinerary(input, totalDays);
  }
};

export const swapActivityWithGemini = async (destination: string, currentPlaceName: string, category: string) => {
  const prompt = `
Give 1 replacement activity recommendation for a trip to "${destination}".
Replacing current activity: "${currentPlaceName}" (${category}).

Return ONLY valid JSON matching this schema:
{
  "place_name": "New Alternative Place Name",
  "description": "Short compelling description of why this is a great alternative.",
  "address": "Address or location area",
  "latitude": 0.0,
  "longitude": 0.0,
  "rating": 4.6,
  "estimated_cost": 20.00,
  "estimated_duration_mins": 60,
  "category": "${category}"
}
`;

  if (!genAI) {
    return {
      place_name: `Alternative Spot in ${destination}`,
      description: `A fantastic alternative activity to replace ${currentPlaceName} featuring local charm.`,
      address: `Central ${destination}`,
      latitude: 48.8566,
      longitude: 2.3522,
      rating: 4.8,
      estimated_cost: 30,
      estimated_duration_mins: 75,
      category,
    };
  }

  try {
    const model = genAI.getGenerativeModel({
      model: 'gemini-1.5-flash',
      generationConfig: { responseMimeType: 'application/json' },
    });
    const result = await model.generateContent(prompt);
    return JSON.parse(result.response.text());
  } catch (error) {
    return {
      place_name: `Alternative Spot in ${destination}`,
      description: `A fantastic alternative activity to replace ${currentPlaceName}.`,
      address: `Central ${destination}`,
      latitude: 48.8566,
      longitude: 2.3522,
      rating: 4.8,
      estimated_cost: 30,
      estimated_duration_mins: 75,
      category,
    };
  }
};

const CITY_COORDINATES: Record<string, { lat: number; lng: number }> = {
  'paris': { lat: 48.8566, lng: 2.3522 },
  'tokyo': { lat: 35.6762, lng: 139.6503 },
  'kyoto': { lat: 35.0116, lng: 135.7681 },
  'new york': { lat: 40.7128, lng: -74.0060 },
  'london': { lat: 51.5074, lng: -0.1278 },
  'rome': { lat: 41.9028, lng: 12.4964 },
  'bali': { lat: -8.4095, lng: 115.1889 },
  'barcelona': { lat: 41.3851, lng: 2.1734 },
  'sydney': { lat: -33.8688, lng: 151.2093 },
  'amalfi': { lat: 40.6340, lng: 14.6027 },
};

function getCityCoords(destination: string) {
  const normalized = destination.toLowerCase();
  for (const [city, coords] of Object.entries(CITY_COORDINATES)) {
    if (normalized.includes(city)) return coords;
  }
  return { lat: 35.6762, lng: 139.6503 };
}

function generateFallbackItinerary(input: GenerateItineraryInput, totalDays: number) {
  const dest = input.destination || 'Paris, France';
  const baseCoords = getCityCoords(dest);
  const sampleDays = [];

  for (let i = 1; i <= totalDays; i++) {
    const d = new Date(input.startDate || Date.now());
    d.setDate(d.getDate() + (i - 1));
    const dateStr = d.toISOString().split('T')[0];

    sampleDays.push({
      day_number: i,
      date: dateStr,
      title: `Day ${i}: Exploring Key Highlights of ${dest}`,
      summary: `Immerse yourself in top cultural landmarks, culinary delights, and scenic views in ${dest}.`,
      activities: [
        {
          time_slot: 'Morning',
          order_index: 1,
          place_name: `${dest} Historic Center & Landmark`,
          description: `Start your day at the iconic historic core of ${dest}. Marvel at architecture and grab artisanal coffee.`,
          address: `Central Square, ${dest}`,
          latitude: baseCoords.lat + (i * 0.005),
          longitude: baseCoords.lng + (i * 0.005),
          rating: 4.8,
          estimated_cost: 20.00,
          estimated_duration_mins: 120,
          category: 'Sightseeing',
        },
        {
          time_slot: 'Afternoon',
          order_index: 2,
          place_name: `Top Rated Bistro & Local Market`,
          description: `Savor authentic local cuisine prepared with fresh seasonal ingredients in a lively atmosphere.`,
          address: `Gourmet Quarter, ${dest}`,
          latitude: baseCoords.lat + 0.004 + (i * 0.005),
          longitude: baseCoords.lng - 0.003 + (i * 0.005),
          rating: 4.7,
          estimated_cost: 35.00,
          estimated_duration_mins: 90,
          category: 'Dining',
        },
        {
          time_slot: 'Evening',
          order_index: 3,
          place_name: `Sunset Promenade & Scenic Overlook`,
          description: `End your evening taking in breathtaking panoramic sunset views across the skyline of ${dest}.`,
          address: `Overlook Hill, ${dest}`,
          latitude: baseCoords.lat - 0.003 + (i * 0.005),
          longitude: baseCoords.lng + 0.004 + (i * 0.005),
          rating: 4.9,
          estimated_cost: 15.00,
          estimated_duration_mins: 90,
          category: 'Culture',
        },
      ],
    });
  }

  return {
    title: `${totalDays}-Day Signature Experience in ${dest}`,
    destination: dest,
    destination_lat: baseCoords.lat,
    destination_lng: baseCoords.lng,
    total_estimated_cost: totalDays * 70,
    cover_image_url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&q=80&w=1200',
    days: sampleDays,
  };
}
