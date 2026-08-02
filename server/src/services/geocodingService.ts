type Coordinates = { latitude: number; longitude: number; address?: string };

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
let lastNominatimRequestAt = 0;

async function nominatimSearch(query: string): Promise<Coordinates | null> {
  // Public Nominatim requires at most one request per second. Geoapify is used
  // first when configured, so this guard is only the no-key compatibility path.
  const waitMs = Math.max(0, 1000 - (Date.now() - lastNominatimRequestAt));
  if (waitMs) await new Promise((resolve) => setTimeout(resolve, waitMs));
  lastNominatimRequestAt = Date.now();
  const url = new URL(NOMINATIM_URL);
  url.search = new URLSearchParams({ q: query, format: 'jsonv2', limit: '1' }).toString();
  const response = await fetch(url, { headers: { 'User-Agent': 'WanderAI-Travel-Planner/1.0' } });
  if (!response.ok) return null;
  const results = await response.json() as Array<{ lat: string; lon: string; display_name: string }>;
  const result = results[0];
  return result ? { latitude: Number(result.lat), longitude: Number(result.lon), address: result.display_name } : null;
}

async function geoapifySearch(query: string): Promise<Coordinates | null> {
  const apiKey = process.env.GEOAPIFY_API_KEY;
  if (!apiKey) return null;
  const url = new URL('https://api.geoapify.com/v1/geocode/search');
  url.search = new URLSearchParams({ text: query, limit: '1', apiKey }).toString();
  const response = await fetch(url);
  if (!response.ok) return null;
  const body = await response.json() as { features?: Array<{ properties?: { lat?: number; lon?: number; formatted?: string } }> };
  const properties = body.features?.[0]?.properties;
  return typeof properties?.lat === 'number' && typeof properties.lon === 'number'
    ? { latitude: properties.lat, longitude: properties.lon, address: properties.formatted }
    : null;
}

export async function geocode(query: string): Promise<Coordinates | null> {
  return (await geoapifySearch(query)) ?? nominatimSearch(query);
}
