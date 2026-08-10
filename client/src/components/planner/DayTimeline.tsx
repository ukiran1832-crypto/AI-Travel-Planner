import React from 'react';
import { motion } from 'framer-motion';
import {
  Clock,
  DollarSign,
  MapPin,
  RefreshCw,
  Trash2,
  Plus,
  Star,
  Compass,
} from 'lucide-react';
import { Activity, ItineraryDay } from '../../types/trip';
import { formatCurrencyAmount } from '../../utils/currency';

interface DayTimelineProps {
  days: ItineraryDay[];
  activeDayIndex: number;
  onSelectDay: (index: number) => void;
  onSelectActivity: (activity: Activity) => void;
  onSwapActivity: (activity: Activity) => void;
  onDeleteActivity: (dayIndex: number, activityIndex: number) => void;
  onAddActivity: (dayIndex: number) => void;
  currency: string;
  currencySymbol?: string;
}

export const DayTimeline: React.FC<DayTimelineProps> = ({
  days,
  activeDayIndex,
  onSelectDay,
  onSelectActivity,
  onSwapActivity,
  onDeleteActivity,
  onAddActivity,
  currency,
  currencySymbol,
}) => {
  const currentDay = days[activeDayIndex] || days[0];

  const getTimeSlotColor = (slot: string) => {
    switch (slot) {
      case 'Morning':
        return 'text-amber-400 bg-amber-500/10 border-amber-500/20';
      case 'Afternoon':
        return 'text-blue-400 bg-blue-500/10 border-blue-500/20';
      case 'Evening':
        return 'text-purple-400 bg-purple-500/10 border-purple-500/20';
      case 'Night':
        return 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20';
      default:
        return 'text-gray-400 bg-gray-500/10 border-gray-500/20';
    }
  };

  return (
    <div className="flex-1 flex flex-col space-y-6">
      {/* Day Tabs */}
      <div className="flex items-center space-x-2 overflow-x-auto pb-2 scrollbar-none">
        {days.map((day, idx) => {
          const isActive = idx === activeDayIndex;
          return (
            <button
              key={idx}
              onClick={() => onSelectDay(idx)}
              className={`px-4 py-2.5 rounded-2xl text-left border shrink-0 transition-all ${
                isActive
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 border-blue-400 text-white shadow-glow'
                  : 'glass-card border-white/10 text-gray-400 hover:text-white hover:bg-white/10'
              }`}
            >
              <p className="text-xs font-bold">Day {day.day_number}</p>
              <p className="text-[10px] opacity-80">{day.date}</p>
            </button>
          );
        })}
      </div>

      {/* Day Overview Header */}
      {currentDay && (
        <div className="glass-panel p-5 rounded-2xl border border-white/10">
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-lg font-bold text-white">{currentDay.title}</h3>
            <span className="text-xs text-blue-400 font-semibold px-2.5 py-1 rounded-lg bg-blue-500/10 border border-blue-500/20">
              {currentDay.activities.length} Activities
            </span>
          </div>
          <p className="text-xs text-gray-400 leading-relaxed">{currentDay.summary}</p>
        </div>
      )}

      {/* Activities Timeline */}
      <div className="space-y-4">
        {currentDay?.activities.map((activity, actIdx) => (
          <motion.div
            key={activity.id || actIdx}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: actIdx * 0.05 }}
            className="glass-panel p-5 rounded-2xl border border-white/10 hover:border-blue-500/30 transition-all group relative"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-3">
              {/* Slot & Place Title */}
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 font-bold text-xs shrink-0 mt-0.5">
                  {actIdx + 1}
                </div>
                <div>
                  <div className="flex items-center space-x-2 mb-1">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md border uppercase tracking-wider ${getTimeSlotColor(
                        activity.time_slot
                      )}`}
                    >
                      {activity.time_slot}
                    </span>
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-white/5 text-gray-300 border border-white/5">
                      {activity.category}
                    </span>
                  </div>

                  <h4
                    onClick={() => onSelectActivity(activity)}
                    className="text-base font-bold text-white hover:text-blue-400 transition-colors cursor-pointer"
                  >
                    {activity.place_name}
                  </h4>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center space-x-2 shrink-0 self-end sm:self-center">
                <button
                  onClick={() => onSwapActivity(activity)}
                  className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-blue-300 hover:text-white flex items-center space-x-1 transition-all"
                  title="AI Swap Activity"
                >
                  <RefreshCw className="w-3 h-3 text-blue-400 group-hover:rotate-180 transition-transform duration-500" />
                  <span>AI Swap</span>
                </button>

                <button
                  onClick={() => onDeleteActivity(activeDayIndex, actIdx)}
                  className="p-1.5 rounded-xl text-gray-500 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                  title="Delete Activity"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Description */}
            <p className="text-xs text-gray-300 leading-relaxed mb-3 pl-11">
              {activity.description}
            </p>

            {/* Details Footer (Address, Duration, Cost, Rating) */}
            <div className="flex flex-wrap items-center gap-4 text-xs text-gray-400 pl-11 pt-2 border-t border-white/5">
              {activity.address && (
                <div className="flex items-center space-x-1">
                  <MapPin className="w-3.5 h-3.5 text-gray-500" />
                  <span className="truncate max-w-[200px]">{activity.address}</span>
                </div>
              )}

              <div className="flex items-center space-x-1">
                <Clock className="w-3.5 h-3.5 text-gray-500" />
                <span>{activity.estimated_duration_mins} mins</span>
              </div>

              <div className="flex items-center space-x-1 text-emerald-400 font-semibold">
                <DollarSign className="w-3.5 h-3.5" />
                <span>Est. {formatCurrencyAmount(activity.estimated_cost, currency, currencySymbol)}</span>
              </div>

              {activity.rating && (
                <div className="flex items-center space-x-1 text-amber-400 font-semibold">
                  <Star className="w-3.5 h-3.5 fill-amber-400" />
                  <span>{activity.rating}</span>
                </div>
              )}
            </div>
          </motion.div>
        ))}
      </div>

      {/* Add Activity Button */}
      <button
        onClick={() => onAddActivity(activeDayIndex)}
        className="w-full py-3 rounded-2xl glass-card border border-dashed border-white/20 hover:border-blue-500/50 text-gray-400 hover:text-white text-xs font-medium flex items-center justify-center space-x-2 transition-all"
      >
        <Plus className="w-4 h-4 text-blue-400" />
        <span>Add Custom Stop / Activity to Day {activeDayIndex + 1}</span>
      </button>
    </div>
  );
};
