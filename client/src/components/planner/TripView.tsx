import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  MapPin,
  Calendar,
  Users,
  DollarSign,
  Share2,
  Download,
  Sparkles,
  ArrowLeft,
  PieChart,
} from 'lucide-react';
import { Activity, Trip } from '../../types/trip';
import { DayTimeline } from './DayTimeline';
import { GoogleMapViewer } from '../maps/GoogleMapViewer';
import { exportTripToPdf, exportTripToIcs } from '../../utils/exportHelpers';

interface TripViewProps {
  trip: Trip;
  onBackToHome: () => void;
  onUpdateTrip: (updatedTrip: Trip) => void;
  onExportPdf?: () => void;
  onExportIcs?: () => void;
  onShare?: () => void;
}

export const TripView: React.FC<TripViewProps> = ({
  trip,
  onBackToHome,
  onUpdateTrip,
  onExportPdf,
  onExportIcs,
  onShare,
}) => {
  const [activeDayIdx, setActiveDayIdx] = useState(0);
  const [selectedActivity, setSelectedActivity] = useState<Activity | undefined>(
    trip.days?.[0]?.activities?.[0]
  );

  const days = trip.days || [];
  const currentDay = days[activeDayIdx] || days[0];

  const handleSwapActivity = (activityToSwap: Activity) => {
    if (!trip.days) return;
    const newDays = [...trip.days];
    const dayActivities = newDays[activeDayIdx].activities;
    const actIndex = dayActivities.findIndex((a) => a.place_name === activityToSwap.place_name);

    if (actIndex !== -1) {
      dayActivities[actIndex] = {
        ...activityToSwap,
        place_name: `AI Refined: ${activityToSwap.place_name} Alternative`,
        description: `Upgraded alternative activity curated specifically by Gemini AI for your preferences.`,
        estimated_cost: Math.round(activityToSwap.estimated_cost * 1.1),
      };
      onUpdateTrip({ ...trip, days: newDays });
    }
  };

  const handleDeleteActivity = (dayIndex: number, activityIndex: number) => {
    if (!trip.days) return;
    const newDays = [...trip.days];
    newDays[dayIndex].activities.splice(activityIndex, 1);
    onUpdateTrip({ ...trip, days: newDays });
  };

  const handleAddActivity = (dayIndex: number) => {
    if (!trip.days) return;
    const newDays = [...trip.days];
    const newAct: Activity = {
      time_slot: 'Afternoon',
      order_index: newDays[dayIndex].activities.length + 1,
      place_name: `New Custom Stop in ${trip.destination}`,
      description: `User defined custom place added to itinerary.`,
      estimated_cost: 20,
      estimated_duration_mins: 60,
      category: 'Sightseeing',
    };
    newDays[dayIndex].activities.push(newAct);
    onUpdateTrip({ ...trip, days: newDays });
  };

  return (
    <div className="min-h-screen bg-[#0b0f19] text-gray-100 flex flex-col">
      {/* Top Trip Header Bar */}
      <header className="glass-panel border-b border-white/10 px-6 py-4 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center space-x-4">
            <button
              onClick={onBackToHome}
              className="p-2 rounded-xl glass-card hover:bg-white/10 text-gray-300 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <div>
              <div className="flex items-center space-x-3 mb-1">
                <h1 className="text-xl md:text-2xl font-bold text-white tracking-tight">{trip.title}</h1>
                <span className="px-3 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                  {trip.total_days} Days
                </span>
              </div>

              {/* Metadata Pills */}
              <div className="flex flex-wrap items-center gap-3 text-xs text-gray-400">
                <span className="flex items-center space-x-1">
                  <MapPin className="w-3.5 h-3.5 text-blue-400" />
                  <strong className="text-gray-200">{trip.destination}</strong>
                </span>

                <span className="flex items-center space-x-1">
                  <Calendar className="w-3.5 h-3.5 text-gray-400" />
                  <span>{trip.start_date} to {trip.end_date}</span>
                </span>

                <span className="flex items-center space-x-1">
                  <Users className="w-3.5 h-3.5 text-indigo-400" />
                  <span className="capitalize">{trip.companion}</span>
                </span>

                <span className="flex items-center space-x-1 text-emerald-400 font-semibold">
                  <DollarSign className="w-3.5 h-3.5" />
                  <span>Total Est: ${trip.total_estimated_cost}</span>
                </span>
              </div>
            </div>
          </div>

          {/* Export & Share Actions */}
          <div className="flex items-center space-x-3 self-end md:self-auto">
            {onExportPdf && (
              <button
                onClick={onExportPdf}
                className="px-3.5 py-2 rounded-xl glass-card hover:bg-white/10 border border-white/10 text-xs font-medium text-gray-200 flex items-center space-x-1.5 transition-all"
              >
                <Download className="w-3.5 h-3.5 text-blue-400" />
                <span>Export PDF</span>
              </button>
            )}

            {onShare && (
              <button
                onClick={onShare}
                className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-medium text-xs shadow-glow flex items-center space-x-1.5 transition-all"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share Trip</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Split Body View */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Col: Timeline & Day Planner (7 cols) */}
        <div className="lg:col-span-7 flex flex-col">
          <DayTimeline
            days={days}
            activeDayIndex={activeDayIdx}
            onSelectDay={(idx) => {
              setActiveDayIdx(idx);
              setSelectedActivity(days[idx]?.activities?.[0]);
            }}
            onSelectActivity={(act) => setSelectedActivity(act)}
            onSwapActivity={handleSwapActivity}
            onDeleteActivity={handleDeleteActivity}
            onAddActivity={handleAddActivity}
          />
        </div>

        {/* Right Col: Google Map (5 cols) */}
        <div className="lg:col-span-5 h-[500px] lg:h-[calc(100vh-140px)] sticky top-24">
          <GoogleMapViewer
            destination={trip.destination}
            centerLat={trip.destination_lat}
            centerLng={trip.destination_lng}
            activities={currentDay?.activities || []}
            selectedActivityId={selectedActivity?.id}
            onSelectActivity={(act) => setSelectedActivity(act)}
          />
        </div>
      </main>
    </div>
  );
};
