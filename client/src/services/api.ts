import { GenerateTripRequest, Trip } from '../types/trip';

const configuredApiUrl = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL;
const API_BASE_URL = (configuredApiUrl || '/api/v1').replace(/\/$/, '').endsWith('/api/v1')
  ? (configuredApiUrl || '/api/v1').replace(/\/$/, '')
  : `${(configuredApiUrl || '/api/v1').replace(/\/$/, '')}/api/v1`;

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
  currency = 'USD',
  budgetTier = 'moderate',
) => {
  const response = await fetch(`${API_BASE_URL}/ai/swap-activity`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ destination, placeName, category, excludedPlaceNames, currency, budgetTier }),
  });
  return parseResponse(response);
};

export type GeocodeResult = {
  latitude: number | null;
  longitude: number | null;
  displayName: string | null;
  address?: string | null;
  found: boolean;
};

export const geocodePlace = async (query: string, destination?: string): Promise<GeocodeResult | null> => {
  const response = await fetch(`${API_BASE_URL}/ai/geocode`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, destination: destination?.trim() || undefined }),
  });
  const result = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(result?.error || `Request failed (${response.status}).`);
  }

  const data = result?.data as GeocodeResult | undefined;
  if (!data?.found || !Number.isFinite(data.latitude) || !Number.isFinite(data.longitude)) {
    return null;
  }

  return data;
};

export const fetchCurrenciesApi = async () => {
  const response = await fetch(`${API_BASE_URL}/ai/currencies`);
  return parseResponse(response) as Promise<Array<{ code: string; name: string; symbol: string }>>;
};

export const convertCurrencyApi = async (fromAmount: number, fromCurrency: string, toCurrency: string) => {
  const response = await fetch(`${API_BASE_URL}/ai/convert-currency`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fromAmount, fromCurrency, toCurrency }),
  });
  return parseResponse(response) as Promise<{ convertedAmount: number; currency: string; symbol: string; formatted: string }>;
};
