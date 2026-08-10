import { GenerateTripRequest, Trip } from '../types/trip';

const API_BASE_URL = import.meta.env.VITE_API_URL?.replace(/\/$/, '');

if (!API_BASE_URL) {
  throw new Error('API is not configured. Set VITE_API_URL to the backend /api/v1 URL.');
}

async function parseResponse(response: Response) {
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(result?.error || `Request failed (${response.status}).`);
  }
  return result?.data;
}

export const generateTripItinerary = async (request: GenerateTripRequest): Promise<Trip> => {
  const response = await fetch(`${API_BASE_URL}/ai/generate-itinerary`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });
  return parseResponse(response);
};

export const swapActivityApi = async (
  destination: string,
  placeName: string,
  category: string,
  excludedPlaceNames: string[],
) => {
  const response = await fetch(`${API_BASE_URL}/ai/swap-activity`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ destination, placeName, category, excludedPlaceNames }),
  });
  return parseResponse(response);
};

export const geocodePlace = async (query: string, destination?: string) => {
  const response = await fetch(`${API_BASE_URL}/ai/geocode`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query, destination }),
  });
  return parseResponse(response) as Promise<{ latitude: number; longitude: number; address: string }>;
};
