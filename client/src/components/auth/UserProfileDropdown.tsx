import React, { useState } from 'react';
import { LogOut, User, DollarSign, ChevronDown, Check } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const UserProfileDropdown: React.FC = () => {
  const { profile, user, signOut, isDemoMode, updateCurrency } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [isCurrencyOpen, setIsCurrencyOpen] = useState(false);

  const currencies = ['USD', 'EUR', 'GBP', 'INR', 'JPY', 'AUD', 'CAD'];

  const initials = profile?.full_name
    ? profile.full_name.split(' ').map((n) => n[0]).join('').toUpperCase().substring(0, 2)
    : user?.email?.substring(0, 2).toUpperCase() || 'US';

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center space-x-2.5 p-1.5 pr-3 rounded-full glass-panel hover:border-blue-500/40 transition-all"
      >
        {profile?.avatar_url ? (
          <img
            src={profile.avatar_url}
            alt="Avatar"
            className="w-8 h-8 rounded-full object-cover border border-white/20"
          />
        ) : (
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-xs font-bold text-white shadow-glow">
            {initials}
          </div>
        )}
        <span className="text-sm font-medium text-gray-200 hidden sm:inline max-w-[120px] truncate">
          {profile?.full_name || user?.email?.split('@')[0]}
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-56 glass-panel rounded-2xl p-2 border border-white/10 shadow-2xl z-50 animate-in fade-in slide-in-from-top-2">
          {/* User Details Header */}
          <div className="px-3 py-2.5 border-b border-white/10 mb-1">
            <p className="text-xs font-semibold text-white truncate">
              {profile?.full_name || 'Traveler'}
            </p>
            <p className="text-[11px] text-gray-400 truncate">
              {user?.email || 'alex.traveler@example.com'}
            </p>
            {isDemoMode && (
              <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-blue-500/20 text-[10px] text-blue-300 font-medium border border-blue-500/30">
                Demo Account Mode
              </span>
            )}
          </div>

          {/* Currency Switcher Dropdown */}
          <div className="relative">
            <button
              onClick={() => setIsCurrencyOpen(!isCurrencyOpen)}
              className="w-full flex items-center justify-between px-3 py-2 text-xs text-gray-300 hover:text-white hover:bg-white/5 rounded-xl transition-colors"
            >
              <div className="flex items-center space-x-2">
                <DollarSign className="w-3.5 h-3.5 text-blue-400" />
                <span>Currency: {profile?.preferred_currency || 'USD'}</span>
              </div>
              <ChevronDown className="w-3 h-3 text-gray-400" />
            </button>

            {isCurrencyOpen && (
              <div className="my-1 p-1 rounded-xl bg-gray-900/90 border border-white/10 grid grid-cols-2 gap-1">
                {currencies.map((curr) => (
                  <button
                    key={curr}
                    onClick={() => {
                      updateCurrency(curr);
                      setIsCurrencyOpen(false);
                    }}
                    className={`px-2 py-1 text-xs rounded-lg text-left flex items-center justify-between ${
                      profile?.preferred_currency === curr
                        ? 'bg-blue-600 text-white font-medium'
                        : 'text-gray-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <span>{curr}</span>
                    {profile?.preferred_currency === curr && <Check className="w-3 h-3" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Sign Out Button */}
          <button
            onClick={() => {
              signOut();
              setIsOpen(false);
            }}
            className="w-full flex items-center space-x-2 px-3 py-2 text-xs text-red-400 hover:bg-red-500/10 rounded-xl transition-colors mt-1"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      )}
    </div>
  );
};
