import React, { useEffect, useMemo, useRef, useState } from 'react';
import { divIcon, LatLngBounds, LatLngExpression } from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { Activity } from '../../types/trip';
import { geocodePlace } from '../../services/api';
import { formatCurrencyAmount } from '../../utils/currency';
import 'leaflet/dist/leaflet.css';

interface OpenStreetMapViewerProps {
  destination: string;
  centerLat?: number;
  centerLng?: number;
  activities: Activity[];
  allActivities?: Activity[];
  onSelectActivity?: (activity: Activity) => void;
  currency: string;
  currencySymbol?: string;
}

const categoryStyles: Record<string, { bg: string; border: string; text: string; iconSvg: string; label: string }> = {
  Dining: {
    bg: '#f59e0b',
    border: '#fef3c7',
    text: '#ffffff',
    label: 'Dining',
    iconSvg: `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>`,
  },
  Sightseeing: {
    bg: '#0284c7',
    border: '#e0f2fe',
    text: '#ffffff',
    label: 'Sightseeing',
    iconSvg: `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>`,
  },
  Activity: {
    bg: '#10b981',
    border: '#d1fae5',
    text: '#ffffff',
    label: 'Activity',
    iconSvg: `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>`,
  },
  Transport: {
    bg: '#8b5cf6',
    border: '#ede9fe',
    text: '#ffffff',
    label: 'Transport',
    iconSvg: `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="11" rx="2"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/></svg>`,
  },
  Hotel: {
    bg: '#6366f1',
    border: '#e0e7ff',
    text: '#ffffff',
    label: 'Hotel',
    iconSvg: `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4v16"/><path d="M2 8h18a2 2 0 0 1 2 2v10"/><path d="M2 17h20"/><path d="M6 8v9"/></svg>`,
  },
  Culture: {
    bg: '#f43f5e',
    border: '#ffe4e6',
    text: '#ffffff',
    label: 'Culture',
    iconSvg: `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 21v-4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v4"/></svg>`,
  },
};

const createCategoryMarkerIcon = (category: string, indexNumber: number) => {
  const style = categoryStyles[category] || categoryStyles.Sightseeing;
  return divIcon({
    className: 'custom-osm-marker',
    html: `
      <div style="
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 32px;
        height: 32px;
        background: ${style.bg};
        color: ${style.text};
        border: 2px solid ${style.border};
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg);
        box-shadow: 0 4px 10px rgba(0, 0, 0, 0.4);
        cursor: pointer;
      ">
        <div style="
          transform: rotate(45deg);
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 2px;
          font-weight: 700;
          font-size: 11px;
          line-height: 1;
        ">
          ${style.iconSvg}
          <span>${indexNumber}</span>
        </div>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
  });
};

function AutoFitBounds({ points }: { points: Array<[number, number]> }) {
  const map = useMap();

  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView(points[0], 14, { animate: true });
    } else {
      const bounds = new LatLngBounds(points);
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15, animate: true });
    }
  }, [map, points]);

  return null;
}

export function OpenStreetMapViewer({
  destination,
  centerLat,
  centerLng,
  activities,
  allActivities,
  onSelectActivity,
  currency,
  currencySymbol,
}: OpenStreetMapViewerProps) {
  const [viewMode, setViewMode] = useState<'day' | 'all'>('day');
  const [geocodedMap, setGeocodedMap] = useState<Record<string, { lat: number; lng: number; address?: string }>>({});
  const [failedGeocodes, setFailedGeocodes] = useState<Record<string, true>>({});
  const geocodeRequests = useRef(new Set<string>());

  const activeRawList = viewMode === 'all' && allActivities && allActivities.length > 0 ? allActivities : activities;

  // Auto-geocode any activities missing lat/lng using backend geocoding service
  useEffect(() => {
    let isCancelled = false;
    const unlocated = activeRawList.filter(
      (act) => {
        const key = `${destination.trim().toLowerCase()}::${act.place_name.trim().toLowerCase()}::${(act.address || '').trim().toLowerCase()}`;
        return (
          act.place_name &&
          (!Number.isFinite(act.latitude) || !Number.isFinite(act.longitude)) &&
          !geocodedMap[key] &&
          !failedGeocodes[key] &&
          !geocodeRequests.current.has(key)
        );
      }
    );

    if (unlocated.length === 0) return;

    const geocodeActivity = async (act: Activity) => {
      const key = `${destination.trim().toLowerCase()}::${act.place_name.trim().toLowerCase()}::${(act.address || '').trim().toLowerCase()}`;
      geocodeRequests.current.add(key);
      try {
        const query = `${act.place_name}, ${destination}${act.address ? `, ${act.address}` : ''}`;
        const coords = await geocodePlace(query, destination);
        if (isCancelled) {
          geocodeRequests.current.delete(key);
          return;
        }

        if (coords && Number.isFinite(coords.latitude) && Number.isFinite(coords.longitude)) {
          setGeocodedMap((prev) => ({
            ...prev,
            [key]: {
              lat: coords.latitude as number,
              lng: coords.longitude as number,
              address: coords.displayName || coords.address || undefined,
            },
          }));
        } else {
          setFailedGeocodes((prev) => ({ ...prev, [key]: true }));
          console.warn(`Could not geocode ${act.place_name}: location not found within ${destination}.`);
        }
      } catch (err) {
        if (!isCancelled) {
          setFailedGeocodes((prev) => ({ ...prev, [key]: true }));
          console.warn(`Could not geocode ${act.place_name}:`, err);
        } else {
          geocodeRequests.current.delete(key);
        }
      }
    };

    unlocated.forEach((act) => {
      void geocodeActivity(act);
    });

    return () => {
      isCancelled = true;
    };
  }, [activeRawList, destination, geocodedMap, failedGeocodes]);

  // Clean and prepare locations for rendering all map markers without dropping valid places
  const locatedActivities = useMemo(() => {
    const seenNames = new Set<string>();
    const result: Array<Activity & { lat: number; lng: number }> = [];

    for (let i = 0; i < activeRawList.length; i += 1) {
      const act = activeRawList[i];
      let lat = act.latitude;
      let lng = act.longitude;

      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        const key = `${destination.trim().toLowerCase()}::${act.place_name.trim().toLowerCase()}::${(act.address || '').trim().toLowerCase()}`;
        const geo = geocodedMap[key];
        if (geo) {
          lat = geo.lat;
          lng = geo.lng;
        }
      }

      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

      const normName = act.place_name.trim().toLowerCase();
      if (seenNames.has(normName)) continue;
      seenNames.add(normName);

      result.push({ ...act, lat: lat!, lng: lng! });
    }

    return result;
  }, [activeRawList, destination, geocodedMap]);

  const mapCenter = useMemo<LatLngExpression | null>(() => {
    if (Number.isFinite(centerLat) && Number.isFinite(centerLng)) return [centerLat!, centerLng!];
    const first = locatedActivities[0];
    return first ? [first.lat, first.lng] : null;
  }, [centerLat, centerLng, locatedActivities]);

  const points = useMemo<Array<[number, number]>>(() => {
    return locatedActivities.map((act) => [act.lat, act.lng]);
  }, [locatedActivities]);

  if (!mapCenter && points.length === 0) {
    return (
      <div className="h-full rounded-2xl glass-panel border border-white/10 grid place-items-center p-6 text-center text-sm text-gray-400">
        Finding map coordinates with OpenStreetMap...
      </div>
    );
  }

  return (
    <div className="h-full rounded-2xl overflow-hidden border border-white/10 flex flex-col relative group">
      {/* View Mode Toggle Header Overlay */}
      <div className="absolute top-3 right-3 z-[1000] flex items-center bg-gray-900/90 backdrop-blur-md p-1 rounded-xl border border-white/10 shadow-lg text-xs font-medium text-gray-300">
        <button
          onClick={() => setViewMode('day')}
          className={`px-2.5 py-1 rounded-lg transition-all ${
            viewMode === 'day' ? 'bg-blue-600 text-white font-semibold shadow' : 'hover:text-white'
          }`}
        >
          Selected Day
        </button>
        {allActivities && allActivities.length > 0 && (
          <button
            onClick={() => setViewMode('all')}
            className={`px-2.5 py-1 rounded-lg transition-all ${
              viewMode === 'all' ? 'bg-blue-600 text-white font-semibold shadow' : 'hover:text-white'
            }`}
          >
            All Days ({locatedActivities.length})
          </button>
        )}
      </div>

      <div className="flex-1 w-full relative">
        <MapContainer center={mapCenter || [0, 0]} zoom={13} scrollWheelZoom className="h-full w-full">
          <AutoFitBounds points={points} />
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {locatedActivities.map((activity, index) => (
            <Marker
              key={`${activity.place_name}-${index}`}
              position={[activity.lat, activity.lng]}
              icon={createCategoryMarkerIcon(activity.category, index + 1)}
              eventHandlers={{ click: () => onSelectActivity?.(activity) }}
            >
              <Popup className="wander-osm-popup">
                <div className="p-1 min-w-[180px]">
                  <div className="flex items-center space-x-1.5 mb-1">
                    <span
                      className="px-2 py-0.5 rounded text-[10px] font-bold text-white uppercase tracking-wider"
                      style={{ backgroundColor: categoryStyles[activity.category]?.bg || '#0284c7' }}
                    >
                      {activity.category}
                    </span>
                    <span className="text-[11px] font-medium text-gray-500">#{index + 1}</span>
                  </div>
                  <h4 className="font-bold text-sm text-gray-900 leading-tight mb-1">{activity.place_name}</h4>
                  <p className="text-xs text-gray-600 leading-normal mb-2">{activity.address || destination}</p>
                  {activity.estimated_cost > 0 && (
                    <div className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded inline-block">
                      Est. {formatCurrencyAmount(activity.estimated_cost, currency, currencySymbol)}
                    </div>
                  )}
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      {/* Category Legend Bar at Bottom */}
      <div className="bg-gray-900/95 backdrop-blur-md border-t border-white/10 px-4 py-2 flex items-center justify-between overflow-x-auto text-[11px] text-gray-300 gap-3 z-10">
        <span className="font-semibold text-gray-400 shrink-0">Map Key:</span>
        <div className="flex items-center space-x-3 overflow-x-auto shrink-0">
          {Object.entries(categoryStyles).map(([cat, style]) => (
            <div key={cat} className="flex items-center space-x-1 shrink-0">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: style.bg }} />
              <span>{style.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
