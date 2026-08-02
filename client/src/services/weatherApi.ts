import { CurrentWeather, DailyWeather, WeatherForecast } from '../types/weather';

const WEATHER_API_URL = 'https://api.open-meteo.com/v1/forecast';
const MAX_FORECAST_DAYS = 16;
const REQUEST_TIMEOUT_MS = 8000;

interface OpenMeteoResponse {
  current?: {
    temperature_2m?: number;
    apparent_temperature?: number;
    relative_humidity_2m?: number;
    weather_code?: number;
    wind_speed_10m?: number;
    time?: string;
  };
  hourly?: {
    time?: string[];
    precipitation_probability?: Array<number | null>;
  };
  daily?: {
    time?: string[];
    weather_code?: number[];
    temperature_2m_min?: number[];
    temperature_2m_max?: number[];
    relative_humidity_2m_mean?: number[];
    wind_speed_10m_max?: number[];
    precipitation_probability_max?: Array<number | null>;
  };
}

function requireNumber(value: number | undefined, field: string) {
  if (typeof value !== 'number') throw new Error(`Weather data is missing ${field}.`);
  return value;
}

function toCurrentWeather(current: OpenMeteoResponse['current'], hourly: OpenMeteoResponse['hourly']): CurrentWeather {
  const currentHourIndex = hourly?.time?.indexOf(current?.time ?? '') ?? -1;
  return {
    temperature: requireNumber(current?.temperature_2m, 'current temperature'),
    apparentTemperature: requireNumber(current?.apparent_temperature, 'feels-like temperature'),
    humidity: requireNumber(current?.relative_humidity_2m, 'current humidity'),
    weatherCode: requireNumber(current?.weather_code, 'current condition'),
    windSpeed: requireNumber(current?.wind_speed_10m, 'current wind speed'),
    rainProbability: currentHourIndex >= 0 ? hourly?.precipitation_probability?.[currentHourIndex] ?? undefined : undefined,
  };
}

function toDailyWeather(daily: OpenMeteoResponse['daily']): DailyWeather[] {
  const dates = daily?.time ?? [];
  return dates.map((date, index) => ({
    date,
    weatherCode: requireNumber(daily?.weather_code?.[index], 'daily condition'),
    temperatureMin: requireNumber(daily?.temperature_2m_min?.[index], 'daily minimum temperature'),
    temperatureMax: requireNumber(daily?.temperature_2m_max?.[index], 'daily maximum temperature'),
    humidity: requireNumber(daily?.relative_humidity_2m_mean?.[index], 'daily humidity'),
    windSpeed: requireNumber(daily?.wind_speed_10m_max?.[index], 'daily wind speed'),
    rainProbability: daily?.precipitation_probability_max?.[index] ?? undefined,
  }));
}

export async function fetchWeatherForecast(latitude: number, longitude: number, tripDays: number): Promise<WeatherForecast> {
  const requestedDays = Math.min(Math.max(1, tripDays), MAX_FORECAST_DAYS);
  const url = new URL(WEATHER_API_URL);
  url.search = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    timezone: 'auto',
    forecast_days: String(requestedDays),
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m',
    hourly: 'precipitation_probability',
    daily: 'weather_code,temperature_2m_min,temperature_2m_max,relative_humidity_2m_mean,wind_speed_10m_max,precipitation_probability_max',
  }).toString();

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`Weather service returned ${response.status}.`);
    const result = await response.json() as OpenMeteoResponse;
    return { current: toCurrentWeather(result.current, result.hourly), daily: toDailyWeather(result.daily), requestedDays };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('Weather request timed out. Please retry.');
    }
    throw error instanceof Error ? error : new Error('Weather is currently unavailable.');
  } finally {
    window.clearTimeout(timeout);
  }
}
