import React, { useState } from 'react';
import { Compass, Sparkles, MapPin, Calendar, HeartHandshake, Menu, X } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthModal } from './components/auth/AuthModal';
import { UserProfileDropdown } from './components/auth/UserProfileDropdown';
import { TripWizardModal } from './components/planner/TripWizardModal';
import { TripView } from './components/planner/TripView';
import { Trip } from './types/trip';
import { exportTripToPdf, exportTripToIcs, formatTripForSharing } from './utils/exportHelpers';
import { ThemeProvider, ThemeToggle } from './context/ThemeContext';

function NavigationHeader({
  onOpenAuth,
  onOpenWizard,
}: {
  onOpenAuth: () => void;
  onOpenWizard: () => void;
}) {
  const { user } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 glass-panel border-b border-white/10 px-4 py-3 sm:px-6 sm:py-4">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-3 cursor-pointer">
          <div className="p-1.5 sm:p-2 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 shadow-glow">
            <Compass className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
          </div>
          <span className="brand-wordmark text-lg sm:text-xl font-bold font-sans tracking-tight bg-gradient-to-r from-white via-gray-200 to-blue-400 bg-clip-text text-transparent">
            WanderAI
          </span>
        </div>

        <nav className="hidden md:flex items-center space-x-6 text-sm font-medium text-gray-300">
          <a href="#features" className="hover:text-blue-400 transition-colors">Features</a>
          <a href="#how-it-works" className="hover:text-blue-400 transition-colors">How it Works</a>
          <a href="#explore" className="hover:text-blue-400 transition-colors">Explore Trips</a>
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <ThemeToggle />
          <button
            onClick={onOpenWizard}
            className="hidden sm:flex px-4 py-2 rounded-xl text-sm font-medium bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-glow transition-all items-center space-x-1.5"
          >
            <Sparkles className="w-4 h-4 text-blue-300" />
            <span>New AI Trip</span>
          </button>

          {user ? (
            <UserProfileDropdown />
          ) : (
            <button
              onClick={onOpenAuth}
              className="hidden sm:block px-4 py-2 rounded-xl text-sm font-medium text-gray-300 hover:text-white hover:bg-white/5 transition-all"
            >
              Sign In
            </button>
          )}
          <button
            type="button"
            aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setIsMenuOpen((open) => !open)}
            className="sm:hidden p-2 rounded-xl glass-card border border-white/10 text-gray-200"
          >
            {isMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>
      {isMenuOpen && (
        <div className="sm:hidden max-w-7xl mx-auto pt-3 mt-1 border-t border-white/10 flex flex-col gap-1">
          <a href="#features" onClick={() => setIsMenuOpen(false)} className="px-3 py-3 rounded-xl text-sm text-gray-300 hover:bg-white/5">Features</a>
          <a href="#how-it-works" onClick={() => setIsMenuOpen(false)} className="px-3 py-3 rounded-xl text-sm text-gray-300 hover:bg-white/5">How it Works</a>
          <a href="#explore" onClick={() => setIsMenuOpen(false)} className="px-3 py-3 rounded-xl text-sm text-gray-300 hover:bg-white/5">Explore Trips</a>
          <button onClick={() => { setIsMenuOpen(false); onOpenWizard(); }} className="mt-1 px-3 py-3 rounded-xl text-left text-sm font-medium text-white bg-blue-600">Plan a New AI Trip</button>
          {!user && <button onClick={() => { setIsMenuOpen(false); onOpenAuth(); }} className="px-3 py-3 rounded-xl text-left text-sm text-gray-300 hover:bg-white/5">Sign In</button>}
        </div>
      )}
    </header>
  );
}

function MainAppContent() {
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [activeTrip, setActiveTrip] = useState<Trip | null>(null);

  const handleTripGenerated = (trip: Trip) => {
    setActiveTrip(trip);
  };

  if (activeTrip) {
    return (
      <TripView
        trip={activeTrip}
        onBackToHome={() => setActiveTrip(null)}
        onUpdateTrip={(updated) => setActiveTrip(updated)}
        onExportPdf={() => exportTripToPdf(activeTrip)}
        onExportIcs={() => exportTripToIcs(activeTrip)}
        onShare={async () => {
          const text = formatTripForSharing(activeTrip);
          const shareUrl = window.location.href;
          try {
            if (navigator.share) {
              await navigator.share({ title: activeTrip.title, text, url: shareUrl });
              return;
            }

            if (navigator.clipboard) {
              await navigator.clipboard.writeText(`${text}\n\nView in WanderAI: ${shareUrl}`);
            } else {
              const textarea = document.createElement('textarea');
              textarea.value = `${text}\n\nView in WanderAI: ${shareUrl}`;
              textarea.style.position = 'fixed';
              textarea.style.opacity = '0';
              document.body.appendChild(textarea);
              textarea.select();
              document.execCommand('copy');
              document.body.removeChild(textarea);
            }
            alert('Trip details copied to clipboard.');
          } catch (error) {
            if (error instanceof DOMException && error.name === 'AbortError') return;
            alert('Unable to share this trip right now.');
          }
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#0b0f19] text-gray-100 selection:bg-blue-500 selection:text-white">
      <NavigationHeader
        onOpenAuth={() => setIsAuthOpen(true)}
        onOpenWizard={() => setIsWizardOpen(true)}
      />

      {/* Main Content Hero */}
      <main className="flex-1 flex flex-col items-center justify-center text-center px-4 pt-16 pb-24 max-w-5xl mx-auto relative overflow-hidden">
        {/* Glowing Background Blur Effects */}
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-blue-600/20 rounded-full filter blur-[120px] pointer-events-none" />
        <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-indigo-600/20 rounded-full filter blur-[120px] pointer-events-none" />

        <div className="inline-flex items-center space-x-2 px-4 py-1.5 rounded-full glass-card border border-blue-500/30 mb-8 animate-pulse-slow">
          <Sparkles className="w-4 h-4 text-blue-400" />
          <span className="text-xs font-semibold tracking-wide text-blue-300 uppercase">
            Next-Gen Gemini 2.0 AI Itinerary Engine
          </span>
        </div>

        <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight leading-tight text-white mb-6">
          Your Personal AI Concierge for <br />
          <span className="bg-gradient-to-r from-blue-400 via-indigo-400 to-purple-400 bg-clip-text text-transparent">
            Unforgettable Adventures
          </span>
        </h1>

        <p className="text-lg md:text-xl text-gray-400 max-w-2xl mb-10 leading-relaxed">
          Describe your dream trip, budget, and travel style. Get a personalized multi-day itinerary with geotagged maps, budget forecasts, and local hidden gems in seconds.
        </p>

        <div className="flex items-center space-x-4 mb-12">
          <button
            onClick={() => setIsWizardOpen(true)}
            className="px-8 py-4 rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-semibold text-base shadow-glow transition-all transform hover:-translate-y-0.5 flex items-center space-x-2"
          >
            <Sparkles className="w-5 h-5 text-blue-300" />
            <span>Plan AI Trip Now</span>
          </button>
        </div>

        {/* Feature Pill Grid */}
        <div id="features" className="scroll-mt-24 grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-4xl text-left mt-6">
          <div className="glass-panel p-6 rounded-2xl hover:border-blue-500/40 transition-all group">
            <MapPin className="w-8 h-8 text-blue-400 mb-4 group-hover:scale-110 transition-transform" />
            <h3 className="text-lg font-semibold text-white mb-1">OpenStreetMap Route View</h3>
            <p className="text-sm text-gray-400">Interactive day-by-day routes with exact location markers, photos, & open hours.</p>
          </div>

          <div className="glass-panel p-6 rounded-2xl hover:border-indigo-500/40 transition-all group">
            <Calendar className="w-8 h-8 text-indigo-400 mb-4 group-hover:scale-110 transition-transform" />
            <h3 className="text-lg font-semibold text-white mb-1">Smart Scheduling</h3>
            <p className="text-sm text-gray-400">Morning, afternoon, and evening activity flow optimized for pacing and travel times.</p>
          </div>

          <div className="glass-panel p-6 rounded-2xl hover:border-purple-500/40 transition-all group">
            <HeartHandshake className="w-8 h-8 text-purple-400 mb-4 group-hover:scale-110 transition-transform" />
            <h3 className="text-lg font-semibold text-white mb-1">AI Swap & Refine</h3>
            <p className="text-sm text-gray-400">Instantly replace any activity with tailored AI alternatives matching your mood.</p>
          </div>
        </div>
      </main>

      <section id="how-it-works" className="scroll-mt-24 w-full max-w-5xl mx-auto px-4 pb-24">
        <div className="glass-panel rounded-2xl border border-white/10 p-6 md:p-8">
          <h2 className="text-2xl font-bold text-white mb-2">How It Works</h2>
          <p className="text-sm text-gray-400 mb-6">A simple flow from trip idea to an interactive travel plan.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              'Choose your starting location, destination, and trip dates.',
              'Select the number of days and travelers.',
              'Choose your travel style, budget, and preferred currency.',
              'Gemini generates a personalized day-by-day itinerary.',
              'Review verified activity locations on the OpenStreetMap view.',
              'Check the weather forecast and estimated trip budget.',
            ].map((step, index) => (
              <div key={step} className="glass-card rounded-xl border border-white/10 p-4 flex items-start gap-3">
                <span className="w-7 h-7 rounded-lg bg-blue-600/20 border border-blue-500/30 text-blue-400 text-xs font-bold grid place-items-center shrink-0">
                  {index + 1}
                </span>
                <p className="text-sm text-gray-300 leading-relaxed">{step}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="explore" className="scroll-mt-24 w-full max-w-5xl mx-auto px-4 pb-24">
        <div className="glass-panel rounded-2xl border border-white/10 p-6 md:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div>
            <h2 className="text-2xl font-bold text-white mb-2">Explore Trips</h2>
            <p className="text-sm text-gray-400 max-w-2xl">
              Create an AI itinerary and explore its day-by-day activities, verified map locations, weather, and estimated budget in one place.
            </p>
          </div>
          <button
            onClick={() => setIsWizardOpen(true)}
            className="shrink-0 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm shadow-glow transition-all"
          >
            Plan a Trip
          </button>
        </div>
      </section>

      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />

      <TripWizardModal
        isOpen={isWizardOpen}
        onClose={() => setIsWizardOpen(false)}
        onTripGenerated={handleTripGenerated}
      />

      {/* Footer */}
      <footer className="glass-panel border-t border-white/10 py-6 text-center text-sm text-gray-500">
        <p>© 2026 WanderAI - AI Travel Planner. All rights reserved.</p>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <MainAppContent />
      </AuthProvider>
    </ThemeProvider>
  );
}
