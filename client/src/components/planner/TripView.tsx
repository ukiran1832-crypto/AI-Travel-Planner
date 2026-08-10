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
import { ActivityModal } from './ActivityModal';
import { WeatherForecastCard } from './WeatherForecastCard';
import { OpenStreetMapViewer } from '../maps/OpenStreetMapViewer';
import { geocodePlace, swapActivityApi } from '../../services/api';

import { TripBudgetCard } from './TripBudgetCard';
import { ThemeToggle } from '../../context/ThemeContext';
import { formatCurrencyAmount } from '../../utils/currency';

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
  const [addDayIndex, setAddDayIndex] = useState<number | null>(null);

  const days = trip.days || [];
  const currentDay = days[activeDayIdx] || days[0];

  const handleSwapActivity = async (activityToSwap: Activity) => {
    if (!trip.days) return;
    const newDays = trip.days.map((day) => ({ ...day, activities: [...day.activities] }));
    const dayActivities = newDays[activeDayIdx].activities;
    const actIndex = dayActivities.findIndex((a) => a.place_name === activityToSwap.place_name);

    if (actIndex !== -1) {
      try {
        const excluded = newDays.flatMap((day) => day.activities.map((activity) => activity.place_name));
        const replacement = await swapActivityApi(trip.destination, activityToSwap.place_name, activityToSwap.category, excluded, trip.currency, trip.budget_tier);
        dayActivities[actIndex] = { ...replacement, order_index: activityToSwap.order_index, time_slot: activityToSwap.time_slot };
        setSelectedActivity(dayActivities[actIndex]);
        onUpdateTrip({ ...trip, days: newDays });
      } catch (error) {
        alert(error instanceof Error ? error.message : 'Unable to swap this activity.');
      }
    }
  };

  const handleDeleteActivity = (dayIndex: number, activityIndex: number) => {
    if (!trip.days) return;
    const newDays = trip.days.map((day) => ({ ...day, activities: [...day.activities] }));
    newDays[dayIndex].activities.splice(activityIndex, 1);
    onUpdateTrip({ ...trip, days: newDays });
  };

  const handleAddActivity = (dayIndex: number) => setAddDayIndex(dayIndex);
  const handleSaveCustomActivity = async (activity: Activity) => {
    if (!trip.days || addDayIndex === null) return;
    try {
      const location = await geocodePlace(`${activity.place_name}, ${trip.destination}${activity.address ? `, ${activity.address}` : ''}`, trip.destination);
      const newDays = trip.days.map((day) => ({ ...day, activities: [...day.activities] }));
      const activities = newDays[addDayIndex].activities;
      activities.push({
        ...activity,
        address: location?.displayName || location?.address || activity.address,
        latitude: location?.latitude ?? undefined,
        longitude: location?.longitude ?? undefined,
        order_index: activities.length + 1,
      });
      onUpdateTrip({ ...trip, days: newDays });
      setAddDayIndex(null);
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Unable to verify this location.');
    }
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
                <span>From: <strong className="text-gray-200">{trip.starting_location}</strong></span>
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
                  <span>Total Est: {formatCurrencyAmount(trip.total_estimated_cost, trip.currency, trip.budget_breakdown?.currency_symbol)}</span>
                </span>
              </div>
            </div>
          </div>

          {/* Export & Share Actions */}
          <div className="flex items-center space-x-3 self-end md:self-auto">
            <ThemeToggle />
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
            currency={trip.currency}
            currencySymbol={trip.budget_breakdown?.currency_symbol}
          />
        </div>

        {/* Right Col: OpenStreetMap (5 cols) */}
        <div className="lg:col-span-5 h-[420px] sm:h-[500px] lg:h-[calc(100dvh-140px)] lg:sticky lg:top-24 lg:self-start">
          <OpenStreetMapViewer
            destination={trip.destination}
            centerLat={trip.destination_lat}
            centerLng={trip.destination_lng}
            activities={currentDay?.activities || []}
            allActivities={days.flatMap((day) => day.activities || [])}
            onSelectActivity={(act) => setSelectedActivity(act)}
            currency={trip.currency}
            currencySymbol={trip.budget_breakdown?.currency_symbol}
          />
        </div>
        <div className="lg:col-span-12 space-y-6">
          <TripBudgetCard trip={trip} />
          <WeatherForecastCard
            destination={trip.destination}
            latitude={trip.destination_lat}
            longitude={trip.destination_lng}
            tripDays={trip.total_days}
          />
        </div>
      </main>
      <ActivityModal isOpen={addDayIndex !== null} dayIndex={addDayIndex ?? 0} currency={trip.currency} onClose={() => setAddDayIndex(null)} onSave={handleSaveCustomActivity} />
    </div>
  );
};
