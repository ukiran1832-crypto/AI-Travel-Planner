import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  MapPin,
  Calendar,
  Users,
  DollarSign,
  Heart,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Compass,
} from 'lucide-react';
import { TravelCompanion, BudgetTier, GenerateTripRequest, Trip } from '../../types/trip';
import { generateTripItinerary } from '../../services/api';

interface TripWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTripGenerated: (trip: Trip) => void;
}

const POPULAR_DESTINATIONS = [
  'Paris, France',
  'Tokyo, Japan',
  'New York, USA',
  'Rome, Italy',
  'Bali, Indonesia',
  'London, UK',
  'Kyoto, Japan',
  'Barcelona, Spain',
];

const COMPANIONS: { id: TravelCompanion; label: string; icon: string }[] = [
  { id: 'solo', label: 'Solo Traveler', icon: '👤' },
  { id: 'couple', label: 'Couple / Romantic', icon: '👩‍❤️‍👨' },
  { id: 'family', label: 'Family with Kids', icon: '👨‍👩‍👧‍👦' },
  { id: 'friends', label: 'Group of Friends', icon: '🎉' },
  { id: 'business', label: 'Work & Leisure', icon: '💼' },
];

const BUDGET_TIERS: { id: BudgetTier; label: string; desc: string; icon: string }[] = [
  { id: 'budget', label: 'Backpacker / Budget', desc: 'Hostels, public transit, street food', icon: '🎒' },
  { id: 'moderate', label: 'Balanced / Moderate', desc: '3-star hotels, local restaurants, taxis', icon: '🏨' },
  { id: 'luxury', label: 'Luxury & Comfort', desc: '5-star resorts, fine dining, private tours', icon: '✨' },
  { id: 'ultra_luxury', label: 'Ultra Luxury', desc: 'Boutique estates, private jets, VIP access', icon: '👑' },
];

const INTEREST_TAGS = [
  'Culinary & Street Food',
  'Museums & History',
  'Nature & Hiking',
  'Nightlife & Bars',
  'Shopping & Boutiques',
  'Relaxation & Spas',
  'Hidden Local Gems',
  'Architecture & Landmarks',
  'Photography Spots',
  'Adventure Sports',
];

export const TripWizardModal: React.FC<TripWizardModalProps> = ({
  isOpen,
  onClose,
  onTripGenerated,
}) => {
  const [step, setStep] = useState(1);
  const [destination, setDestination] = useState('Tokyo, Japan');
  const [startDate, setStartDate] = useState('2026-09-10');
  const [endDate, setEndDate] = useState('2026-09-14');
  const [companion, setCompanion] = useState<TravelCompanion>('couple');
  const [budgetTier, setBudgetTier] = useState<BudgetTier>('moderate');
  const [selectedInterests, setSelectedInterests] = useState<string[]>([
    'Culinary & Street Food',
    'Museums & History',
    'Hidden Local Gems',
  ]);
  const [customPrompt, setCustomPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationTip, setGenerationTip] = useState('Analyzing city maps & local hot spots...');

  if (!isOpen) return null;

  const toggleInterest = (interest: string) => {
    if (selectedInterests.includes(interest)) {
      setSelectedInterests(selectedInterests.filter((i) => i !== interest));
    } else {
      setSelectedInterests([...selectedInterests, interest]);
    }
  };

  const handleGenerate = async () => {
    setIsGenerating(true);

    const tips = [
      'Querying Gemini 2.0 AI for geotagged places...',
      'Optimizing daily route travel distances...',
      'Calculating budget estimates & hidden gems...',
      'Finalizing your personalized itinerary...',
    ];

    let tipIdx = 0;
    const interval = setInterval(() => {
      tipIdx = (tipIdx + 1) % tips.length;
      setGenerationTip(tips[tipIdx]);
    }, 1500);

    try {
      const request: GenerateTripRequest = {
        destination,
        startDate,
        endDate,
        companion,
        budgetTier,
        interests: selectedInterests,
        customPrompt,
      };

      const generatedTrip = await generateTripItinerary(request);
      clearInterval(interval);
      setIsGenerating(false);
      onTripGenerated(generatedTrip);
      onClose();
    } catch (err) {
      clearInterval(interval);
      setIsGenerating(false);
      alert('Failed to generate trip. Please try again.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="relative w-full max-w-2xl glass-panel p-8 rounded-3xl border border-white/10 shadow-2xl overflow-hidden min-h-[520px] flex flex-col justify-between"
      >
        {/* Close Button */}
        {!isGenerating && (
          <button
            onClick={onClose}
            className="absolute top-5 right-5 p-2 text-gray-400 hover:text-white rounded-full hover:bg-white/10 transition-colors z-10"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        {isGenerating ? (
          /* Loading State */
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
            <div className="relative mb-8">
              <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-blue-600 via-indigo-600 to-purple-600 animate-spin-slow flex items-center justify-center shadow-glow">
                <Compass className="w-12 h-12 text-white animate-pulse" />
              </div>
              <div className="absolute inset-0 rounded-full border-2 border-blue-400/40 animate-ping" />
            </div>

            <h3 className="text-2xl font-bold text-white mb-2">Creating Your Dream Trip</h3>
            <p className="text-sm text-blue-400 font-medium animate-pulse mb-6">{generationTip}</p>

            <div className="w-64 bg-white/10 h-2 rounded-full overflow-hidden">
              <div className="bg-gradient-to-r from-blue-500 to-indigo-500 h-full w-2/3 animate-pulse" />
            </div>
          </div>
        ) : (
          /* Wizard Flow Steps */
          <>
            {/* Step Indicator Header */}
            <div>
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center space-x-2">
                  <span className="w-8 h-8 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-xs font-bold border border-blue-500/30">
                    0{step}
                  </span>
                  <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                    Step {step} of 3
                  </span>
                </div>
                <div className="flex space-x-1.5">
                  {[1, 2, 3].map((s) => (
                    <div
                      key={s}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        s === step ? 'w-8 bg-blue-500' : s < step ? 'w-4 bg-blue-500/40' : 'w-4 bg-white/10'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* STEP 1: Destination & Dates */}
              {step === 1 && (
                <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
                  <h2 className="text-2xl font-bold text-white mb-1">Where are you heading?</h2>
                  <p className="text-sm text-gray-400 mb-6">Choose your destination and travel dates.</p>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-gray-400 mb-1">Destination City or Region</label>
                      <div className="relative">
                        <MapPin className="absolute left-3.5 top-3.5 w-4 h-4 text-blue-400" />
                        <input
                          type="text"
                          value={destination}
                          onChange={(e) => setDestination(e.target.value)}
                          placeholder="e.g. Paris, Tokyo, Amalfi Coast..."
                          className="w-full pl-10 pr-4 py-3 rounded-xl glass-input text-sm font-medium"
                        />
                      </div>
                    </div>

                    {/* Popular Chips */}
                    <div>
                      <span className="text-[11px] font-medium text-gray-400 block mb-2">Popular Destinations</span>
                      <div className="flex flex-wrap gap-2">
                        {POPULAR_DESTINATIONS.map((dest) => (
                          <button
                            key={dest}
                            onClick={() => setDestination(dest)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                              destination === dest
                                ? 'bg-blue-600 text-white shadow-glow'
                                : 'bg-white/5 hover:bg-white/10 text-gray-300 border border-white/5'
                            }`}
                          >
                            {dest}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Dates */}
                    <div className="grid grid-cols-2 gap-4 pt-2">
                      <div>
                        <label className="block text-xs font-medium text-gray-400 mb-1">Start Date</label>
                        <div className="relative">
                          <Calendar className="absolute left-3.5 top-3.5 w-4 h-4 text-gray-400" />
                          <input
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="w-full pl-10 pr-4 py-2.5 rounded-xl glass-input text-sm"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-400 mb-1">End Date</label>
                        <div className="relative">
                          <Calendar className="absolute left-3.5 top-3.5 w-4 h-4 text-gray-400" />
                          <input
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="w-full pl-10 pr-4 py-2.5 rounded-xl glass-input text-sm"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* STEP 2: Travelers & Budget */}
              {step === 2 && (
                <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
                  <h2 className="text-2xl font-bold text-white mb-1">Who is traveling & budget?</h2>
                  <p className="text-sm text-gray-400 mb-6">Select your companion style and spending preference.</p>

                  <div className="space-y-5">
                    {/* Companions */}
                    <div>
                      <label className="block text-xs font-medium text-gray-400 mb-2 flex items-center space-x-1">
                        <Users className="w-3.5 h-3.5 text-blue-400" />
                        <span>Travel Group</span>
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {COMPANIONS.map((c) => (
                          <button
                            key={c.id}
                            onClick={() => setCompanion(c.id)}
                            className={`p-3 rounded-xl text-left border transition-all ${
                              companion === c.id
                                ? 'bg-blue-600/20 border-blue-500 text-white shadow-glow'
                                : 'glass-card border-white/5 text-gray-300 hover:border-white/20'
                            }`}
                          >
                            <span className="text-lg block mb-1">{c.icon}</span>
                            <span className="text-xs font-semibold block">{c.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Budget Tier */}
                    <div>
                      <label className="block text-xs font-medium text-gray-400 mb-2 flex items-center space-x-1">
                        <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Budget Style</span>
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {BUDGET_TIERS.map((b) => (
                          <button
                            key={b.id}
                            onClick={() => setBudgetTier(b.id)}
                            className={`p-3 rounded-xl text-left border transition-all ${
                              budgetTier === b.id
                                ? 'bg-emerald-600/20 border-emerald-500 text-white'
                                : 'glass-card border-white/5 text-gray-300 hover:border-white/20'
                            }`}
                          >
                            <div className="flex items-center space-x-2 mb-1">
                              <span>{b.icon}</span>
                              <span className="text-xs font-bold">{b.label}</span>
                            </div>
                            <p className="text-[10px] text-gray-400 line-clamp-1">{b.desc}</p>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* STEP 3: Interests & Custom Requests */}
              {step === 3 && (
                <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
                  <h2 className="text-2xl font-bold text-white mb-1">What do you love?</h2>
                  <p className="text-sm text-gray-400 mb-5">Pick your interests and add special requests.</p>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-gray-400 mb-2 flex items-center space-x-1">
                        <Heart className="w-3.5 h-3.5 text-rose-400" />
                        <span>Select Favorite Activities</span>
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {INTEREST_TAGS.map((tag) => {
                          const isSelected = selectedInterests.includes(tag);
                          return (
                            <button
                              key={tag}
                              onClick={() => toggleInterest(tag)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
                                isSelected
                                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 border-blue-400 text-white shadow-glow'
                                  : 'glass-card border-white/10 text-gray-300 hover:bg-white/10'
                              }`}
                            >
                              {tag}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-gray-400 mb-1">
                        Custom Requests or Dietary Needs (Optional)
                      </label>
                      <textarea
                        rows={2}
                        value={customPrompt}
                        onChange={(e) => setCustomPrompt(e.target.value)}
                        placeholder="e.g. Vegetarian food spots only, prefer walkable routes..."
                        className="w-full p-3 rounded-xl glass-input text-xs"
                      />
                    </div>
                  </div>
                </motion.div>
              )}
            </div>

            {/* Bottom Actions Footer */}
            <div className="flex items-center justify-between pt-6 border-t border-white/10">
              {step > 1 ? (
                <button
                  onClick={() => setStep(step - 1)}
                  className="px-4 py-2.5 rounded-xl glass-card text-xs font-medium text-gray-300 hover:text-white flex items-center space-x-2 transition-all"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
              ) : (
                <div />
              )}

              {step < 3 ? (
                <button
                  onClick={() => setStep(step + 1)}
                  className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium text-xs shadow-glow flex items-center space-x-2 transition-all"
                >
                  <span>Next Step</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  onClick={handleGenerate}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-bold text-xs shadow-glow flex items-center space-x-2 transition-all"
                >
                  <Sparkles className="w-4 h-4 text-blue-300" />
                  <span>Generate AI Itinerary</span>
                </button>
              )}
            </div>
          </>
        )}
      </motion.div>
    </div>
  );
};
