export type Coordinates = { latitude: number; longitude: number; address?: string; city?: string; country?: string };

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
const GEOAPIFY_URL = 'https://api.geoapify.com/v1/geocode/search';
const GEOAPIFY_API_KEY = process.env.GEOAPIFY_API_KEY?.trim();

let lastNominatimRequestAt = 0;
const geocodeCache = new Map<string, Coordinates | null>();

/**
 * Calculates distance in kilometers between two lat/lng coordinates (Haversine formula).
 */
export function getDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Validates whether candidate coordinates belong to the target destination.
 */
export function isValidForDestination(
  candidate: Coordinates,
  destinationCoords?: Coordinates | null,
  maxDistanceKm = 80
): boolean {
  if (!destinationCoords) return true; // If no destination center available, cannot validate spatially
  const dist = getDistanceKm(destinationCoords.latitude, destinationCoords.longitude, candidate.latitude, candidate.longitude);
  return dist <= maxDistanceKm;
}

/**
 * Single Geoapify Geocoding API call with location bias if destination coordinates are available.
 */
async function geoapifySingleQuery(
  query: string,
  destinationCoords?: Coordinates | null
): Promise<Coordinates | null> {
  if (!GEOAPIFY_API_KEY) return null;

  try {
    const url = new URL(GEOAPIFY_URL);
    const params: Record<string, string> = {
      text: query,
      apiKey: GEOAPIFY_API_KEY,
      limit: '1',
      format: 'json',
    };

    if (destinationCoords) {
      params.bias = `proximity:${destinationCoords.longitude},${destinationCoords.latitude}`;
      params.filter = `circle:${destinationCoords.longitude},${destinationCoords.latitude},80000`; // 80km radius filter
    }

    url.search = new URLSearchParams(params).toString();

    const response = await fetch(url.toString(), {
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) return null;

    const data = (await response.json()) as {
      results?: Array<{
        lat?: number;
        lon?: number;
        formatted?: string;
        city?: string;
        country?: string;
      }>;
    };

    const first = data?.results?.[0];
    if (first && typeof first.lat === 'number' && typeof first.lon === 'number' && !isNaN(first.lat) && !isNaN(first.lon)) {
      return {
        latitude: first.lat,
        longitude: first.lon,
        address: first.formatted || query,
        city: first.city,
        country: first.country,
      };
    }
  } catch (error) {
    console.warn(`[Geoapify Geocoder] Error for query "${query}":`, error);
  }

  return null;
}

/**
 * Single Nominatim Geocoding API call with viewbox bias if destination coordinates are available.
 */
async function nominatimSingleQuery(
  query: string,
  destinationCoords?: Coordinates | null
): Promise<Coordinates | null> {
  // Enforce OpenStreetMap Nominatim 1 request per second policy
  const waitMs = Math.max(0, 1000 - (Date.now() - lastNominatimRequestAt));
  if (waitMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
  lastNominatimRequestAt = Date.now();

  try {
    const url = new URL(NOMINATIM_URL);
    const params: Record<string, string> = {
      q: query,
      format: 'jsonv2',
      addressdetails: '1',
      limit: '1',
    };

    if (destinationCoords) {
      // Create ~80km bounding box around destination center (approx. 0.72 degrees)
      const delta = 0.72;
      const minLon = destinationCoords.longitude - delta;
      const minLat = destinationCoords.latitude - delta;
      const maxLon = destinationCoords.longitude + delta;
      const maxLat = destinationCoords.latitude + delta;
      params.viewbox = `${minLon},${maxLat},${maxLon},${minLat}`;
      params.bounded = '1';
    }

    url.search = new URLSearchParams(params).toString();

    const response = await fetch(url, {
      headers: {
        'User-Agent': 'WanderAI-Travel-Planner/1.0 (https://openstreetmap.org)',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });

    if (!response.ok) return null;

    const results = (await response.json()) as Array<{
      lat: string;
      lon: string;
      display_name: string;
      address?: { city?: string; town?: string; village?: string; country?: string };
    }>;

    const result = results[0];
    if (result && !isNaN(Number(result.lat)) && !isNaN(Number(result.lon))) {
      return {
        latitude: Number(result.lat),
        longitude: Number(result.lon),
        address: result.display_name,
        city: result.address?.city || result.address?.town || result.address?.village,
        country: result.address?.country,
      };
    }
  } catch (error) {
    console.warn(`[Nominatim Geocoder] Error for query "${query}":`, error);
  }

  return null;
}

/**
 * Geocodes a place query with destination awareness and spatial validation.
 */
export async function geocode(
  query: string,
  destinationName?: string,
  destinationCoords?: Coordinates | null
): Promise<Coordinates | null> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return null;

  const destLabel = destinationName?.trim().toLowerCase() || 'global';
  const cacheKey = `${destLabel}::${cleanQuery.toLowerCase()}`;

  if (geocodeCache.has(cacheKey)) {
    const cached = geocodeCache.get(cacheKey) ?? null;
    if (cached) {
      console.log(`[Geocoder Cache Hit] Query: "${cleanQuery}" -> Lat: ${cached.latitude}, Lng: ${cached.longitude}`);
    }
    return cached;
  }

  console.log(`[Geocoder Search] Selected destination: "${destinationName || 'N/A'}", Query: "${cleanQuery}"`);

  // Build candidate query list MUST contain destination context when possible
  const queriesToTry: string[] = [];

  if (destinationName && !cleanQuery.toLowerCase().includes(destinationName.toLowerCase())) {
    queriesToTry.push(`${cleanQuery}, ${destinationName}`);
  } else {
    queriesToTry.push(cleanQuery);
  }

  // If query has multiple parts, e.g. "Lotus Temple, New Delhi", try combining with destination country
  if (destinationName && destinationName.includes(',')) {
    const destParts = destinationName.split(',').map((p) => p.trim());
    const country = destParts[destParts.length - 1];
    if (country && !queriesToTry[0].toLowerCase().includes(country.toLowerCase())) {
      queriesToTry.push(`${cleanQuery}, ${country}`);
    }
  }

  for (const q of queriesToTry) {
    // 1. Try Geoapify
    let result = await geoapifySingleQuery(q, destinationCoords);
    if (result && isValidForDestination(result, destinationCoords)) {
      const dist = destinationCoords ? getDistanceKm(destinationCoords.latitude, destinationCoords.longitude, result.latitude, result.longitude).toFixed(1) : 'N/A';
      console.log(`[Geocoder Verified - Geoapify] Query: "${q}" | Address: "${result.address}" | Lat: ${result.latitude}, Lng: ${result.longitude} | Distance from center: ${dist} km`);
      geocodeCache.set(cacheKey, result);
      return result;
    }

    // 2. Try Nominatim (bounded viewbox)
    result = await nominatimSingleQuery(q, destinationCoords);
    if (result && isValidForDestination(result, destinationCoords)) {
      const dist = destinationCoords ? getDistanceKm(destinationCoords.latitude, destinationCoords.longitude, result.latitude, result.longitude).toFixed(1) : 'N/A';
      console.log(`[Geocoder Verified - Nominatim] Query: "${q}" | Address: "${result.address}" | Lat: ${result.latitude}, Lng: ${result.longitude} | Distance from center: ${dist} km`);
      geocodeCache.set(cacheKey, result);
      return result;
    }

    // 3. Try Nominatim (unbounded query containing explicit destination string)
    if (q.toLowerCase().includes((destinationName || '').toLowerCase())) {
      result = await nominatimSingleQuery(q, null);
      if (result && isValidForDestination(result, destinationCoords)) {
        const dist = destinationCoords ? getDistanceKm(destinationCoords.latitude, destinationCoords.longitude, result.latitude, result.longitude).toFixed(1) : 'N/A';
        console.log(`[Geocoder Verified - Nominatim Unbounded] Query: "${q}" | Address: "${result.address}" | Lat: ${result.latitude}, Lng: ${result.longitude} | Distance from center: ${dist} km`);
        geocodeCache.set(cacheKey, result);
        return result;
      }
    }
  }

  console.warn(`[Geocoder Failed] Could not verify query "${cleanQuery}" within destination "${destinationName || 'N/A'}"`);
  geocodeCache.set(cacheKey, null);
  return null;
}


