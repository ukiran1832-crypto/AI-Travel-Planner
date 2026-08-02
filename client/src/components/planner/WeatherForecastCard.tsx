import React, { useEffect, useState } from 'react';
import {
  Cloud, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Droplets,
  Loader2, RefreshCw, Sun, Thermometer, Umbrella, Wind,
} from 'lucide-react';
import { fetchWeatherForecast } from '../../services/weatherApi';
import { DailyWeather, WeatherForecast } from '../../types/weather';

interface WeatherForecastCardProps {
  destination: string;
  latitude?: number;
  longitude?: number;
  tripDays: number;
}

function WeatherIcon({ code, className = 'w-5 h-5' }: { code: number; className?: string }) {
  if (code === 0) return <Sun className={className} />;
  if (code <= 2) return <CloudSun className={className} />;
  if (code === 3) return <Cloud className={className} />;
  if (code === 45 || code === 48) return <CloudFog className={className} />;
  if (code >= 71 && code <= 77) return <CloudSnow className={className} />;
  if (code >= 95) return <CloudLightning className={className} />;
  return <CloudRain className={className} />;
}

function weatherCondition(code: number) {
  if (code === 0) return 'Clear sky';
  if (code <= 2) return 'Partly cloudy';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Foggy';
  if (code >= 51 && code <= 67) return 'Rain showers';
  if (code >= 71 && code <= 77) return 'Snow showers';
  if (code >= 80 && code <= 82) return 'Rain showers';
  if (code >= 85 && code <= 86) return 'Snow showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Variable conditions';
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
    .format(new Date(`${date}T00:00:00`));
}

function DailyForecast({ day }: { day: DailyWeather }) {
  return (
    <div className="min-w-[148px] flex-1 rounded-xl border border-white/10 bg-white/[0.03] p-3">
      <p className="text-xs font-semibold text-white">{formatDate(day.date)}</p>
      <div className="mt-3 flex items-center gap-2 text-blue-300">
        <WeatherIcon code={day.weatherCode} />
        <span className="text-xs text-gray-300">{weatherCondition(day.weatherCode)}</span>
      </div>
      <p className="mt-3 text-sm font-semibold text-white">{Math.round(day.temperatureMin)}° / {Math.round(day.temperatureMax)}°C</p>
      <div className="mt-3 space-y-1.5 text-[11px] text-gray-400">
        <p className="flex items-center gap-1.5"><Droplets className="w-3 h-3 text-blue-400" />Humidity {Math.round(day.humidity)}%</p>
        <p className="flex items-center gap-1.5"><Wind className="w-3 h-3 text-indigo-400" />Wind {Math.round(day.windSpeed)} km/h</p>
        {typeof day.rainProbability === 'number' && <p className="flex items-center gap-1.5"><Umbrella className="w-3 h-3 text-sky-400" />Rain {Math.round(day.rainProbability)}%</p>}
      </div>
    </div>
  );
}

export const WeatherForecastCard: React.FC<WeatherForecastCardProps> = ({ destination, latitude, longitude, tripDays }) => {
  const [weather, setWeather] = useState<WeatherForecast | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      setError('Weather is unavailable because this itinerary has no destination coordinates.');
      setLoading(false);
      return () => { active = false; };
    }

    setLoading(true);
    setError(null);
    fetchWeatherForecast(latitude!, longitude!, tripDays)
      .then((forecast) => { if (active) setWeather(forecast); })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : 'Weather is currently unavailable.'); })
      .finally(() => { if (active) setLoading(false); });

    return () => { active = false; };
  }, [latitude, longitude, tripDays, retryCount]);

  return (
    <section className="glass-panel rounded-2xl border border-white/10 p-5 md:p-6" aria-live="polite">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-400">Destination weather</p>
          <h2 className="mt-1 text-xl font-bold text-white">{destination}</h2>
        </div>
        {!loading && <button onClick={() => setRetryCount((count) => count + 1)} className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-gray-300 hover:bg-white/10 hover:text-white"><RefreshCw className="w-3.5 h-3.5" />Retry</button>}
      </div>

      {loading && <div className="flex items-center gap-2 py-10 text-sm text-gray-400"><Loader2 className="w-5 h-5 animate-spin text-blue-400" />Loading weather forecast…</div>}

      {error && !loading && <div className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">{error}</div>}

      {weather && !loading && (
        <>
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl bg-blue-500/10 p-4 text-sm">
            <div className="flex items-center gap-2 text-blue-300"><WeatherIcon code={weather.current.weatherCode} className="w-8 h-8" /><span className="font-semibold">{weatherCondition(weather.current.weatherCode)}</span></div>
            <div><span className="text-2xl font-bold text-white">{Math.round(weather.current.temperature)}°C</span><span className="ml-2 text-gray-400">Feels like {Math.round(weather.current.apparentTemperature)}°C</span></div>
            <div className="flex flex-wrap gap-4 text-gray-300"><span className="flex items-center gap-1"><Droplets className="w-4 h-4 text-blue-400" />{Math.round(weather.current.humidity)}%</span><span className="flex items-center gap-1"><Wind className="w-4 h-4 text-indigo-400" />{Math.round(weather.current.windSpeed)} km/h</span>{typeof weather.current.rainProbability === 'number' && <span className="flex items-center gap-1"><Umbrella className="w-4 h-4 text-sky-400" />Rain {Math.round(weather.current.rainProbability)}%</span>}</div>
          </div>
          <div className="mt-5 flex gap-3 overflow-x-auto pb-1">{weather.daily.map((day) => <DailyForecast key={day.date} day={day} />)}</div>
          {weather.daily.length < tripDays && <p className="mt-4 text-xs text-gray-400">Forecast available for the next {weather.daily.length} days.</p>}
        </>
      )}
    </section>
  );
};
