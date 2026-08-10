export type TripStatus = 'draft' | 'planned' | 'ongoing' | 'completed' | 'archived';
export type TravelCompanion = 'solo' | 'couple' | 'family' | 'friends' | 'business';
export type BudgetTier = 'budget' | 'moderate' | 'luxury' | 'ultra_luxury';

export interface BudgetBreakdown {
  currency: string;
  currency_symbol: string;
  exchange_rate: number;
  travel_to_destination: number;
  accommodation: number;
  food: number;
  local_transportation: number;
  transportation: number;
  activities: number;
  miscellaneous: number;
  total: number;
  per_traveler: number;
  per_day: number;
  per_traveler_per_day: number;
}

export interface Activity {
  id?: string;
  day_id?: string;
  trip_id?: string;
  time_slot: 'Morning' | 'Afternoon' | 'Evening' | 'Night';
  order_index: number;
  place_name: string;
  description: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  rating?: number;
  photo_url?: string;
  estimated_cost: number;
  estimated_duration_mins: number;
  category: 'Dining' | 'Sightseeing' | 'Activity' | 'Transport' | 'Hotel' | 'Culture';
}

export interface ItineraryDay {
  id?: string;
  trip_id?: string;
  day_number: number;
  date: string;
  title: string;
  summary: string;
  activities: Activity[];
}

export interface Trip {
  id?: string;
  user_id?: string;
  title: string;
  starting_location: string;
  destination: string;
  destination_lat?: number;
  destination_lng?: number;
  start_date: string;
  end_date: string;
  total_days: number;
  companion: TravelCompanion;
  travelers_count: number;
  currency: string;
  budget_tier: BudgetTier;
  interests: string[];
  total_estimated_cost: number;
  budget_breakdown?: BudgetBreakdown;
  cover_image_url?: string;
  status: TripStatus;
  is_public: boolean;
  share_code?: string;
  created_at?: string;
  updated_at?: string;
  days?: ItineraryDay[];
}

export interface GenerateTripRequest {
  startingLocation: string;
  destination: string;
  startDate: string;
  endDate: string;
  companion: TravelCompanion;
  travelersCount?: number;
  currency?: string;
  budgetTier: BudgetTier;
  interests: string[];
  customPrompt?: string;
}

