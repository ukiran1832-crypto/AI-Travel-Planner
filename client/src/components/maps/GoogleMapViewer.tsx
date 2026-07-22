import React, { useState } from 'react';
import { MapPin, Navigation, ExternalLink, Star } from 'lucide-react';
import { Activity } from '../../types/trip';

interface GoogleMapViewerProps {
  destination: string;
  centerLat?: number;
  centerLng?: number;
  activities: Activity[];
  selectedActivityId?: string;
  onSelectActivity?: (activity: Activity) => void;
}

export const GoogleMapViewer: React.FC<GoogleMapViewerProps> = ({
  destination,
  centerLat = 48.8566,
  centerLng = 2.3522,
  activities,
  selectedActivityId,
  onSelectActivity,
}) => {
  const [activePin, setActivePin] = useState<Activity | null>(activities[0] || null);

  const googleApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

  return (
    <div className="relative w-full h-full rounded-2xl overflow-hidden glass-panel border border-white/10 flex flex-col">
      {/* Map Header Overlay */}
      <div className="absolute top-4 left-4 right-4 z-10 flex items-center justify-between pointer-events-none">
        <div className="glass-panel px-4 py-2 rounded-xl border border-white/10 flex items-center space-x-2 pointer-events-auto shadow-lg">
          <Navigation className="w-4 h-4 text-blue-400" />
          <span className="text-xs font-semibold text-white">{destination}</span>
          <span className="text-[10px] text-gray-400">({activities.length} Stops)</span>
        </div>

        <a
          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(destination)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="glass-panel p-2 rounded-xl hover:bg-white/10 text-gray-300 hover:text-white pointer-events-auto transition-colors"
          title="Open in Google Maps"
        >
          <ExternalLink className="w-4 h-4" />
        </a>
      </div>

      {/* Embed Map or Fallback Interactive Map Container */}
      <div className="w-full h-full relative bg-gray-900/80 flex items-center justify-center overflow-hidden">
        {googleApiKey ? (
          <iframe
            title="Google Map"
            width="100%"
            height="100%"
            style={{ border: 0, filter: 'invert(90%) hue-rotate(180deg) contrast(90%)' }}
            loading="lazy"
            allowFullScreen
            src={`https://www.google.com/maps/embed/v1/place?key=${googleApiKey}&q=${encodeURIComponent(
              activePin?.place_name || destination
            )}`}
          />
        ) : (
          /* Simulated Dark Mode Geotagged Map Canvas */
          <div className="relative w-full h-full bg-[#111625] flex flex-col justify-between p-6 overflow-hidden">
            {/* Background Grid Pattern */}
            <div
              className="absolute inset-0 opacity-15"
              style={{
                backgroundImage: 'radial-gradient(#3b82f6 1px, transparent 1px)',
                backgroundSize: '24px 24px',
              }}
            />

            {/* Interactive Pins Floating Map Container */}
            <div className="relative z-10 flex-1 flex flex-wrap items-center justify-center gap-6 p-4">
              {activities.map((act, index) => {
                const isSelected = selectedActivityId === act.id || activePin?.place_name === act.place_name;
                return (
                  <button
                    key={index}
                    onClick={() => {
                      setActivePin(act);
                      if (onSelectActivity) onSelectActivity(act);
                    }}
                    className={`group relative p-3 rounded-2xl border transition-all transform hover:scale-105 flex items-center space-x-3 text-left ${
                      isSelected
                        ? 'bg-blue-600/30 border-blue-400 text-white shadow-glow backdrop-blur-md'
                        : 'glass-card border-white/10 text-gray-300 hover:border-white/20'
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shadow-md ${
                        isSelected ? 'bg-blue-500 text-white animate-bounce' : 'bg-gray-800 text-blue-400'
                      }`}
                    >
                      {index + 1}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-white max-w-[140px] truncate">{act.place_name}</p>
                      <p className="text-[10px] text-gray-400 flex items-center space-x-1">
                        <MapPin className="w-2.5 h-2.5 text-blue-400" />
                        <span>{act.time_slot}</span>
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Place Detail Card Overlay */}
            {activePin && (
              <div className="relative z-20 glass-panel p-4 rounded-2xl border border-white/10 shadow-2xl flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white font-bold text-sm">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white">{activePin.place_name}</h4>
                    <p className="text-xs text-gray-400 line-clamp-1">{activePin.address || destination}</p>
                  </div>
                </div>

                <div className="flex items-center space-x-3 text-xs">
                  {activePin.rating && (
                    <span className="flex items-center space-x-1 text-amber-400 font-semibold bg-amber-500/10 px-2 py-1 rounded-lg">
                      <Star className="w-3 h-3 fill-amber-400" />
                      <span>{activePin.rating}</span>
                    </span>
                  )}
                  <span className="text-emerald-400 font-semibold bg-emerald-500/10 px-2 py-1 rounded-lg">
                    ${activePin.estimated_cost}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
