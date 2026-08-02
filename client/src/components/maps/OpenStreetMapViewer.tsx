import { useEffect, useMemo } from 'react';
import { divIcon, LatLngExpression } from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { Activity } from '../../types/trip';
import 'leaflet/dist/leaflet.css';

interface OpenStreetMapViewerProps {
  destination: string;
  centerLat?: number;
  centerLng?: number;
  activities: Activity[];
  onSelectActivity?: (activity: Activity) => void;
}

function RecenterMap({ center }: { center: LatLngExpression }) {
  const map = useMap();
  useEffect(() => { map.setView(center, map.getZoom()); }, [center, map]);
  return null;
}

const markerIcon = (number: number) => divIcon({
  className: 'wander-map-marker',
  html: `<span>${number}</span>`,
  iconSize: [28, 28],
  iconAnchor: [14, 28],
});

export function OpenStreetMapViewer({ destination, centerLat, centerLng, activities, onSelectActivity }: OpenStreetMapViewerProps) {
  const locatedActivities = activities.filter((activity) => Number.isFinite(activity.latitude) && Number.isFinite(activity.longitude));
  const center = useMemo<LatLngExpression | null>(() => {
    if (Number.isFinite(centerLat) && Number.isFinite(centerLng)) return [centerLat!, centerLng!];
    const first = locatedActivities[0];
    return first ? [first.latitude!, first.longitude!] : null;
  }, [centerLat, centerLng, locatedActivities]);

  if (!center) {
    return <div className="h-full rounded-2xl glass-panel border border-white/10 grid place-items-center p-6 text-center text-sm text-gray-400">Map coordinates are unavailable for this itinerary.</div>;
  }

  return (
    <div className="h-full rounded-2xl overflow-hidden border border-white/10">
      <MapContainer center={center} zoom={13} scrollWheelZoom className="h-full w-full" aria-label={`Map of ${destination}`}>
        <RecenterMap center={center} />
        <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        {locatedActivities.map((activity, index) => (
          <Marker key={`${activity.place_name}-${index}`} position={[activity.latitude!, activity.longitude!]} icon={markerIcon(index + 1)} eventHandlers={{ click: () => onSelectActivity?.(activity) }}>
            <Popup><strong>{activity.place_name}</strong><br />{activity.address || destination}</Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
