export type Coordinates = { latitude: number; longitude: number; address?: string };

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
let lastNominatimRequestAt = 0;
const geocodeCache = new Map<string, Coordinates | null>();

async function nominatimSingleQuery(query: string): Promise<Coordinates | null> {
  const cacheKey = query.trim().toLowerCase();
  if (geocodeCache.has(cacheKey)) {
    return geocodeCache.get(cacheKey) ?? null;
  }

  // Enforce OpenStreetMap Nominatim 1 request per second policy
  const waitMs = Math.max(0, 1000 - (Date.now() - lastNominatimRequestAt));
  if (waitMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
  lastNominatimRequestAt = Date.now();

  try {
    const url = new URL(NOMINATIM_URL);
    url.search = new URLSearchParams({
      q: query,
      format: 'jsonv2',
      addressdetails: '1',
      limit: '1',
    }).toString();

    const response = await fetch(url, {
      headers: {
        'User-Agent': 'WanderAI-Travel-Planner/1.0 (https://openstreetmap.org)',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });

    if (!response.ok) {
      geocodeCache.set(cacheKey, null);
      return null;
    }

    const results = (await response.json()) as Array<{
      lat: string;
      lon: string;
      display_name: string;
    }>;

    const result = results[0];
    if (result && !isNaN(Number(result.lat)) && !isNaN(Number(result.lon))) {
      const coords: Coordinates = {
        latitude: Number(result.lat),
        longitude: Number(result.lon),
        address: result.display_name,
      };
      geocodeCache.set(cacheKey, coords);
      return coords;
    }
  } catch (error) {
    console.warn(`[Nominatim Geocoder] Error for query "${query}":`, error);
  }

  geocodeCache.set(cacheKey, null);
  return null;
}

export async function geocode(query: string): Promise<Coordinates | null> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return null;

  // Primary: Nominatim with full query
  let result = await nominatimSingleQuery(cleanQuery);
  if (result) return result;

  // Fallback 1: If query has commas (e.g., "Place, Destination, Country"), try reducing terms
  if (cleanQuery.includes(',')) {
    const parts = cleanQuery.split(',').map((p) => p.trim()).filter(Boolean);
    if (parts.length > 2) {
      const simplified = `${parts[0]}, ${parts[parts.length - 1]}`;
      result = await nominatimSingleQuery(simplified);
      if (result) return result;
    }
    // Fallback 2: Just the main place name
    result = await nominatimSingleQuery(parts[0]);
    if (result) return result;
  }

  return null;
}

