-- AI Travel Planner Database Schema (Supabase PostgreSQL)

-- 1. Create Enums
CREATE TYPE trip_status AS ENUM ('draft', 'planned', 'ongoing', 'completed', 'archived');
CREATE TYPE travel_companion AS ENUM ('solo', 'couple', 'family', 'friends', 'business');
CREATE TYPE budget_tier AS ENUM ('budget', 'moderate', 'luxury', 'ultra_luxury');

-- 2. User Profiles Table (Synced with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT,
  avatar_url TEXT,
  preferred_currency VARCHAR(3) DEFAULT 'USD',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Trips Table
CREATE TABLE IF NOT EXISTS public.trips (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  title VARCHAR(255) NOT NULL,
  destination VARCHAR(255) NOT NULL,
  destination_lat DOUBLE PRECISION,
  destination_lng DOUBLE PRECISION,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  total_days INT NOT NULL,
  companion travel_companion DEFAULT 'solo',
  budget_tier budget_tier DEFAULT 'moderate',
  interests TEXT[] DEFAULT '{}',
  total_estimated_cost NUMERIC(10, 2) DEFAULT 0,
  cover_image_url TEXT,
  status trip_status DEFAULT 'planned',
  is_public BOOLEAN DEFAULT false,
  share_code VARCHAR(64) UNIQUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Itinerary Days Table
CREATE TABLE IF NOT EXISTS public.itinerary_days (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  trip_id UUID REFERENCES public.trips(id) ON DELETE CASCADE NOT NULL,
  day_number INT NOT NULL,
  date DATE NOT NULL,
  title VARCHAR(255),
  summary TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Activities Table
CREATE TABLE IF NOT EXISTS public.activities (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  day_id UUID REFERENCES public.itinerary_days(id) ON DELETE CASCADE NOT NULL,
  trip_id UUID REFERENCES public.trips(id) ON DELETE CASCADE NOT NULL,
  time_slot VARCHAR(50) NOT NULL,
  order_index INT NOT NULL,
  place_name VARCHAR(255) NOT NULL,
  description TEXT,
  address TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  google_place_id VARCHAR(255),
  rating NUMERIC(3, 2),
  photo_url TEXT,
  estimated_cost NUMERIC(10, 2) DEFAULT 0,
  estimated_duration_mins INT DEFAULT 60,
  category VARCHAR(100) DEFAULT 'Sightseeing',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Row Level Security (RLS) Policies
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.itinerary_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
CREATE POLICY "Users can read own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Trips Policies
CREATE POLICY "Users can manage their own trips" ON public.trips FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Public trips viewable by anyone" ON public.trips FOR SELECT USING (is_public = true);

-- Itinerary Days Policies
CREATE POLICY "Users can manage itinerary days for their trips" ON public.itinerary_days 
  FOR ALL USING (EXISTS (SELECT 1 FROM public.trips WHERE trips.id = itinerary_days.trip_id AND trips.user_id = auth.uid()));

-- Activities Policies
CREATE POLICY "Users can manage activities for their trips" ON public.activities 
  FOR ALL USING (EXISTS (SELECT 1 FROM public.trips WHERE trips.id = activities.trip_id AND trips.user_id = auth.uid()));
