export type Coordinates = { latitude: number; longitude: number; address?: string; city?: string; country?: string };

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
const GEOAPIFY_URL = 'https://api.geoapify.com/v1/geocode/search';

let lastNominatimRequestAt = 0;
const geocodeCache = new Map<string, Coordinates | null>();

const COUNTRY_ALIASES: Record<string, string[]> = {
  uae: ['uae', 'united arab emirates', 'u a e'],
  usa: ['usa', 'united states', 'united states of america', 'us'],
  uk: ['uk', 'united kingdom', 'great britain', 'england', 'scotland', 'wales'],
  india: ['india', 'bharat'],
  japan: ['japan', 'nippon'],
  france: ['france'],
};

function normalizeToken(value: string): string {
  return value.toLowerCase().replace(/[^\p{L}\p{N}\s]+/gu, ' ').replace(/\s+/g, ' ').trim();
}

function parseDestinationParts(destinationName?: string): { city?: string; region?: string; country?: string } {
  if (!destinationName) return {};
  const parts = destinationName.split(',').map((part) => part.trim()).filter(Boolean);
  if (parts.length === 0) return {};
  if (parts.length === 1) return { city: parts[0] };
  return {
    city: parts[0],
    region: parts.length > 2 ? parts.slice(1, -1).join(', ') : undefined,
    country: parts[parts.length - 1],
  };
}

function countriesMatch(expectedCountry: string, actualCountry?: string): boolean {
  if (!actualCountry) return true;
  const expected = normalizeToken(expectedCountry);
  const actual = normalizeToken(actualCountry);
  if (!expected || !actual) return true;
  if (actual.includes(expected) || expected.includes(actual)) return true;

  for (const aliases of Object.values(COUNTRY_ALIASES)) {
    const expectedHit = aliases.some((alias) => expected.includes(alias) || alias.includes(expected));
    const actualHit = aliases.some((alias) => actual.includes(alias) || alias.includes(actual));
    if (expectedHit && actualHit) return true;
  }

  return false;
}

export function buildGeocodeQueries(query: string, destinationName?: string): string[] {
  const cleanQuery = query.trim();
  if (!cleanQuery) return [];

  const dest = destinationName?.trim();
  if (!dest) return [cleanQuery];

  const queries: string[] = [];
  const destParts = parseDestinationParts(dest);
  const queryLower = cleanQuery.toLowerCase();
  const destLower = dest.toLowerCase();

  if (!queryLower.includes(destLower)) {
    queries.push(`${cleanQuery}, ${dest}`);
  } else {
    queries.push(cleanQuery);
  }

  if (destParts.country && !queryLower.includes(destParts.country.toLowerCase())) {
    if (destParts.city) {
      queries.push(`${cleanQuery}, ${destParts.city}, ${destParts.country}`);
    }
    queries.push(`${cleanQuery}, ${destParts.country}`);
  } else if (destParts.city && !queryLower.includes(destParts.city.toLowerCase())) {
    queries.push(`${cleanQuery}, ${destParts.city}`);
  }

  return [...new Set(queries.map((item) => item.trim()).filter(Boolean))];
}

/**
 * Calculates distance in kilometers between two lat/lng coordinates (Haversine formula).
 */
export function getDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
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
  destinationName?: string,
  maxDistanceKm = 80
): boolean {
  const destParts = parseDestinationParts(destinationName);

  if (destParts.country && candidate.country && !countriesMatch(destParts.country, candidate.country)) {
    return false;
  }

  if (!destinationCoords) return true;

  const dist = getDistanceKm(
    destinationCoords.latitude,
    destinationCoords.longitude,
    candidate.latitude,
    candidate.longitude
  );
  return dist <= maxDistanceKm;
}

function pickValidResult(
  results: Coordinates[],
  destinationCoords?: Coordinates | null,
  destinationName?: string
): Coordinates | null {
  for (const result of results) {
    if (isValidForDestination(result, destinationCoords, destinationName)) {
      return result;
    }
  }
  return null;
}

/**
 * Single Geoapify Geocoding API call with location bias if destination coordinates are available.
 */
async function geoapifyQuery(
  query: string,
  destinationCoords?: Coordinates | null
): Promise<Coordinates[]> {
  const geoapifyApiKey = process.env.GEOAPIFY_API_KEY?.trim();
  if (!geoapifyApiKey) return [];

  try {
    const url = new URL(GEOAPIFY_URL);
    const params: Record<string, string> = {
      text: query,
      apiKey: geoapifyApiKey,
      limit: '5',
      format: 'json',
    };

    if (destinationCoords) {
      params.bias = `proximity:${destinationCoords.longitude},${destinationCoords.latitude}`;
      params.filter = `circle:${destinationCoords.longitude},${destinationCoords.latitude},80000`;
    }

    url.search = new URLSearchParams(params).toString();

    const response = await fetch(url.toString(), {
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) return [];

    const data = (await response.json()) as {
      results?: Array<{
        lat?: number;
        lon?: number;
        formatted?: string;
        city?: string;
        country?: string;
      }>;
    };

    return (data?.results || [])
      .filter((item) => typeof item.lat === 'number' && typeof item.lon === 'number' && !isNaN(item.lat) && !isNaN(item.lon))
      .map((item) => ({
        latitude: item.lat!,
        longitude: item.lon!,
        address: item.formatted || query,
        city: item.city,
        country: item.country,
      }));
  } catch (error) {
    console.warn(`[Geoapify Geocoder] Error for query "${query}":`, error);
  }

  return [];
}

/**
 * Single Nominatim Geocoding API call with optional viewbox bias.
 */
async function nominatimQuery(
  query: string,
  destinationCoords?: Coordinates | null
): Promise<Coordinates[]> {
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
      limit: '5',
    };

    if (destinationCoords) {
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

    if (!response.ok) return [];

    const results = (await response.json()) as Array<{
      lat: string;
      lon: string;
      display_name: string;
      address?: { city?: string; town?: string; village?: string; state?: string; country?: string };
    }>;

    return results
      .filter((item) => !isNaN(Number(item.lat)) && !isNaN(Number(item.lon)))
      .map((item) => ({
        latitude: Number(item.lat),
        longitude: Number(item.lon),
        address: item.display_name,
        city: item.address?.city || item.address?.town || item.address?.village,
        country: item.address?.country,
      }));
  } catch (error) {
    console.warn(`[Nominatim Geocoder] Error for query "${query}":`, error);
  }

  return [];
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
    return geocodeCache.get(cacheKey) ?? null;
  }

  console.log(`[Geocoder Search] Selected destination: "${destinationName || 'N/A'}", Query: "${cleanQuery}"`);

  const queriesToTry = buildGeocodeQueries(cleanQuery, destinationName);

  for (const q of queriesToTry) {
    const geoapifyResults = await geoapifyQuery(q, destinationCoords);
    const geoapifyMatch = pickValidResult(geoapifyResults, destinationCoords, destinationName);
    if (geoapifyMatch) {
      geocodeCache.set(cacheKey, geoapifyMatch);
      return geoapifyMatch;
    }

    const nominatimBounded = await nominatimQuery(q, destinationCoords);
    const nominatimBoundedMatch = pickValidResult(nominatimBounded, destinationCoords, destinationName);
    if (nominatimBoundedMatch) {
      geocodeCache.set(cacheKey, nominatimBoundedMatch);
      return nominatimBoundedMatch;
    }

  }

  console.warn(`[Geocoder Failed] Could not verify query "${cleanQuery}" within destination "${destinationName || 'N/A'}"`);
  geocodeCache.set(cacheKey, null);
  return null;
}
