import React, { useState, useEffect } from 'react';
import { DollarSign, Building, Utensils, Bus, Ticket, PieChart, Users, Calendar, ArrowRightLeft } from 'lucide-react';
import { Trip, BudgetBreakdown } from '../../types/trip';
import { convertCurrencyApi } from '../../services/api';

interface TripBudgetCardProps {
  trip: Trip;
}

const SUPPORTED_DISPLAY_CURRENCIES = [
  { code: 'INR', label: 'INR (₹)', symbol: '₹' },
  { code: 'USD', label: 'USD ($)', symbol: '$' },
  { code: 'EUR', label: 'EUR (€)', symbol: '€' },
  { code: 'AED', label: 'AED (د.إ)', symbol: 'د.إ' },
  { code: 'GBP', label: 'GBP (£)', symbol: '£' },
  { code: 'JPY', label: 'JPY (¥)', symbol: '¥' },
  { code: 'AUD', label: 'AUD (A$)', symbol: 'A$' },
  { code: 'CAD', label: 'CAD (C$)', symbol: 'C$' },
  { code: 'SGD', label: 'SGD (S$)', symbol: 'S$' },
  { code: 'SAR', label: 'SAR (﷼)', symbol: '﷼' },
  { code: 'CHF', label: 'CHF (CHF)', symbol: 'CHF' },
  { code: 'CNY', label: 'CNY (¥)', symbol: '¥' },
];

export const TripBudgetCard: React.FC<TripBudgetCardProps> = ({ trip }) => {
  const travelers = Math.max(1, trip.travelers_count || 1);
  const days = Math.max(1, trip.total_days || 1);
  const baseCurrency = trip.currency || 'USD';

  const [activeCurrency, setActiveCurrency] = useState<string>(baseCurrency);
  const [breakdown, setBreakdown] = useState<BudgetBreakdown | undefined>(trip.budget_breakdown);
  const [isConverting, setIsConverting] = useState<boolean>(false);

  // Sync state if trip changes
  useEffect(() => {
    setActiveCurrency(trip.currency || 'USD');
    setBreakdown(trip.budget_breakdown);
  }, [trip]);

  // Default fallback calculation if breakdown is missing
  const activeBreakdown = breakdown || {
    currency: trip.currency || 'USD',
    currency_symbol: '$',
    exchange_rate: 1,
    travel_to_destination: Math.round(trip.total_estimated_cost * 0.15),
    accommodation: Math.round(trip.total_estimated_cost * 0.37),
    food: Math.round(trip.total_estimated_cost * 0.22),
    local_transportation: Math.round(trip.total_estimated_cost * 0.10),
    transportation: Math.round(trip.total_estimated_cost * 0.12),
    activities: Math.round(trip.total_estimated_cost * 0.10),
    miscellaneous: Math.round(trip.total_estimated_cost * 0.06),
    total: trip.total_estimated_cost,
    per_traveler: Math.round(trip.total_estimated_cost / travelers),
    per_day: Math.round(trip.total_estimated_cost / days),
    per_traveler_per_day: Math.round(trip.total_estimated_cost / (travelers * days)),
  };

  const handleCurrencyChange = async (newCurrency: string) => {
    if (newCurrency === activeCurrency) return;
    setIsConverting(true);
    try {
      const convert = async (amount: number) => {
        const res = await convertCurrencyApi(amount, activeCurrency, newCurrency);
        return res.convertedAmount;
      };

      const [travel, accom, food, local, act, misc] = await Promise.all([
        convert(activeBreakdown.travel_to_destination),
        convert(activeBreakdown.accommodation),
        convert(activeBreakdown.food),
        convert(activeBreakdown.local_transportation),
        convert(activeBreakdown.activities),
        convert(activeBreakdown.miscellaneous),
      ]);

      const total = travel + accom + food + local + act + misc;
      const targetSymbol = SUPPORTED_DISPLAY_CURRENCIES.find((c) => c.code === newCurrency)?.symbol || newCurrency;

      setBreakdown({
        currency: newCurrency,
        currency_symbol: targetSymbol,
        exchange_rate: 1,
        travel_to_destination: travel,
        accommodation: accom,
        food: food,
        local_transportation: local,
        transportation: travel + local,
        activities: act,
        miscellaneous: misc,
        total: total,
        per_traveler: Math.round(total / travelers),
        per_day: Math.round(total / days),
        per_traveler_per_day: Math.round(total / (travelers * days)),
      });
      setActiveCurrency(newCurrency);
    } catch (err) {
      console.warn('Currency conversion failed:', err);
    } finally {
      setIsConverting(false);
    }
  };

  const formatAmount = (num: number) => {
    const symbol = activeBreakdown.currency_symbol || '$';
    const cleanNum = Math.round(num).toLocaleString('en-US');
    return `${symbol}${cleanNum}`;
  };

  const categories = [
    { label: 'Travel to destination', amount: activeBreakdown.travel_to_destination, icon: ArrowRightLeft, color: 'text-cyan-400', bg: 'bg-cyan-500/10' },
    { label: 'Accommodation', amount: activeBreakdown.accommodation, icon: Building, color: 'text-blue-400', bg: 'bg-blue-500/10' },
    { label: 'Food', amount: activeBreakdown.food, icon: Utensils, color: 'text-amber-400', bg: 'bg-amber-500/10' },
    { label: 'Local transportation', amount: activeBreakdown.local_transportation, icon: Bus, color: 'text-purple-400', bg: 'bg-purple-500/10' },
    { label: 'Activities', amount: activeBreakdown.activities, icon: Ticket, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
    { label: 'Miscellaneous', amount: activeBreakdown.miscellaneous, icon: PieChart, color: 'text-rose-400', bg: 'bg-rose-500/10' },
  ];

  return (
    <div className="rounded-3xl glass-panel border border-white/10 p-6 shadow-2xl relative overflow-hidden my-6">
      {/* Background Accent glow */}
      <div className="absolute -right-16 -top-16 w-48 h-48 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/10">
        <div>
          <div className="flex items-center space-x-2 mb-1">
            <DollarSign className="w-5 h-5 text-emerald-400" />
            <h3 className="text-xl font-bold text-white tracking-tight">ESTIMATED TRIP BUDGET</h3>
          </div>
          <p className="text-xs text-gray-400 flex flex-wrap items-center gap-3">
            <span>From: <strong>{trip.starting_location}</strong></span>
            <span>To: <strong>{trip.destination}</strong></span>
            <span className="flex items-center space-x-1">
              <Calendar className="w-3.5 h-3.5 text-blue-400" />
              <span>Duration: <strong>{days} Days</strong></span>
            </span>
            <span className="flex items-center space-x-1">
              <Users className="w-3.5 h-3.5 text-indigo-400" />
              <span>Travelers: <strong>{travelers}</strong></span>
            </span>
            <span>Style: <strong className="capitalize">{trip.budget_tier.replace('_', ' ')}</strong></span>
          </p>
        </div>

        {/* Currency Switcher */}
        <div className="flex items-center space-x-2 bg-gray-900/80 p-1.5 rounded-2xl border border-white/10 self-start sm:self-auto">
          <ArrowRightLeft className="w-4 h-4 text-emerald-400 ml-2" />
          <span className="text-xs font-semibold text-gray-400">Currency:</span>
          <select
            value={activeCurrency}
            disabled={isConverting}
            onChange={(e) => handleCurrencyChange(e.target.value)}
            className="bg-gray-800 text-white text-xs font-bold py-1.5 px-3 rounded-xl border border-white/10 focus:outline-none focus:border-emerald-500 transition-colors"
          >
            {SUPPORTED_DISPLAY_CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Budget Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 pt-6">
        {/* Left Col: Category breakdown (7 cols) */}
        <div className="md:col-span-7 space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3">Cost Breakdown</h4>
          {categories.map((cat) => {
            const Icon = cat.icon;
            const pct = Math.round((cat.amount / (activeBreakdown.total || 1)) * 100);
            return (
              <div key={cat.label} className="glass-card p-3 rounded-2xl border border-white/5 flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className={`p-2 rounded-xl ${cat.bg}`}>
                    <Icon className={`w-4 h-4 ${cat.color}`} />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-gray-200 block">{cat.label}</span>
                    <span className="text-[10px] text-gray-400">{pct}% of budget</span>
                  </div>
                </div>
                <span className="text-sm font-bold text-white">{formatAmount(cat.amount)}</span>
              </div>
            );
          })}
        </div>

        {/* Right Col: Summary Totals Card (5 cols) */}
        <div className="md:col-span-5 flex flex-col justify-between bg-gradient-to-br from-emerald-950/40 via-gray-900/60 to-gray-950/80 p-5 rounded-2xl border border-emerald-500/20 shadow-glow">
          <div>
            <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider block mb-1">
              Estimated Total
            </span>
            <div className="text-3xl md:text-4xl font-extrabold text-white tracking-tight mb-4">
              {formatAmount(activeBreakdown.total)}
            </div>
            <div className="h-px bg-white/10 my-4" />

            {/* Metrics Breakdown */}
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between text-gray-300">
                <span className="text-gray-400">Per Traveler ({travelers}):</span>
                <span className="font-bold text-white">{formatAmount(activeBreakdown.per_traveler)}</span>
              </div>
              <div className="flex items-center justify-between text-gray-300">
                <span className="text-gray-400">Per Day ({days}):</span>
                <span className="font-bold text-white">{formatAmount(activeBreakdown.per_day)}</span>
              </div>
              <div className="flex items-center justify-between text-emerald-300 font-semibold pt-1 border-t border-white/5">
                <span>Per Traveler / Day:</span>
                <span className="font-extrabold text-emerald-400">{formatAmount(activeBreakdown.per_traveler_per_day)}</span>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-3 border-t border-white/10 text-[10px] text-gray-400 text-center">
            Estimated budget. Currency conversion is applied once using current rates ({activeCurrency}).
          </div>
        </div>
      </div>
    </div>
  );
};
