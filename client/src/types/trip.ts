export type TripStatus = 'draft' | 'planned' | 'ongoing' | 'completed' | 'archived';
export type TravelCompanion = 'solo' | 'couple' | 'family' | 'friends' | 'business';
export type BudgetTier = 'budget' | 'moderate' | 'luxury' | 'ultra_luxury';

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
  google_place_id?: string;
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
  destination: string;
  destination_lat?: number;
  destination_lng?: number;
  start_date: string;
  end_date: string;
  total_days: number;
  companion: TravelCompanion;
  budget_tier: BudgetTier;
  interests: string[];
  total_estimated_cost: number;
  cover_image_url?: string;
  status: TripStatus;
  is_public: boolean;
  share_code?: string;
  created_at?: string;
  updated_at?: string;
  days?: ItineraryDay[];
}

export interface GenerateTripRequest {
  destination: string;
  startDate: string;
  endDate: string;
  companion: TravelCompanion;
  budgetTier: BudgetTier;
  interests: string[];
  customPrompt?: string;
}
