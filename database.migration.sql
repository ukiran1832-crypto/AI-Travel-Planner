-- Production-safe migration for an existing AI Travel Planner Supabase project.
-- It is idempotent: it creates only objects that are absent and never deletes
-- or rewrites application data. Run this file, not database.sql.

-- Required enum types and any values missing from a prior version.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'public'::regnamespace AND typname = 'trip_status') THEN
    CREATE TYPE public.trip_status AS ENUM ('draft', 'planned', 'ongoing', 'completed', 'archived');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'public'::regnamespace AND typname = 'travel_companion') THEN
    CREATE TYPE public.travel_companion AS ENUM ('solo', 'couple', 'family', 'friends', 'business');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'public'::regnamespace AND typname = 'budget_tier') THEN
    CREATE TYPE public.budget_tier AS ENUM ('budget', 'moderate', 'luxury', 'ultra_luxury');
  END IF;
END $$;

ALTER TYPE public.trip_status ADD VALUE IF NOT EXISTS 'draft';
ALTER TYPE public.trip_status ADD VALUE IF NOT EXISTS 'planned';
ALTER TYPE public.trip_status ADD VALUE IF NOT EXISTS 'ongoing';
ALTER TYPE public.trip_status ADD VALUE IF NOT EXISTS 'completed';
ALTER TYPE public.trip_status ADD VALUE IF NOT EXISTS 'archived';
ALTER TYPE public.travel_companion ADD VALUE IF NOT EXISTS 'solo';
ALTER TYPE public.travel_companion ADD VALUE IF NOT EXISTS 'couple';
ALTER TYPE public.travel_companion ADD VALUE IF NOT EXISTS 'family';
ALTER TYPE public.travel_companion ADD VALUE IF NOT EXISTS 'friends';
ALTER TYPE public.travel_companion ADD VALUE IF NOT EXISTS 'business';
ALTER TYPE public.budget_tier ADD VALUE IF NOT EXISTS 'budget';
ALTER TYPE public.budget_tier ADD VALUE IF NOT EXISTS 'moderate';
ALTER TYPE public.budget_tier ADD VALUE IF NOT EXISTS 'luxury';
ALTER TYPE public.budget_tier ADD VALUE IF NOT EXISTS 'ultra_luxury';

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT, avatar_url TEXT, preferred_currency VARCHAR(3) DEFAULT 'USD',
  created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.trips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL, starting_location VARCHAR(255) NOT NULL DEFAULT '', destination VARCHAR(255) NOT NULL, destination_lat DOUBLE PRECISION, destination_lng DOUBLE PRECISION,
  start_date DATE NOT NULL, end_date DATE NOT NULL, total_days INT NOT NULL,
  companion public.travel_companion DEFAULT 'solo', budget_tier public.budget_tier DEFAULT 'moderate', interests TEXT[] DEFAULT '{}',
  travelers_count INT NOT NULL DEFAULT 1, currency VARCHAR(3) NOT NULL DEFAULT 'USD', budget_breakdown JSONB, total_estimated_cost NUMERIC(10,2) DEFAULT 0, cover_image_url TEXT, status public.trip_status DEFAULT 'planned',
  is_public BOOLEAN DEFAULT false, share_code VARCHAR(64) UNIQUE, created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.itinerary_days (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), trip_id UUID NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  day_number INT NOT NULL, date DATE NOT NULL, title VARCHAR(255), summary TEXT, created_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), day_id UUID NOT NULL REFERENCES public.itinerary_days(id) ON DELETE CASCADE,
  trip_id UUID NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE, time_slot VARCHAR(50) NOT NULL, order_index INT NOT NULL,
  place_name VARCHAR(255) NOT NULL, description TEXT, address TEXT, latitude DOUBLE PRECISION, longitude DOUBLE PRECISION,
  rating NUMERIC(3,2), photo_url TEXT, estimated_cost NUMERIC(10,2) DEFAULT 0, estimated_duration_mins INT DEFAULT 60,
  category VARCHAR(100) DEFAULT 'Sightseeing', created_at TIMESTAMPTZ DEFAULT now()
);

-- Add only missing fields. They are nullable so existing rows remain valid.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS full_name TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS preferred_currency VARCHAR(3) DEFAULT 'USD';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now();
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS destination_lat DOUBLE PRECISION;
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS destination_lng DOUBLE PRECISION;
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS starting_location VARCHAR(255) NOT NULL DEFAULT '';
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS travelers_count INT NOT NULL DEFAULT 1;
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS currency VARCHAR(3) NOT NULL DEFAULT 'USD';
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS budget_breakdown JSONB;
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS interests TEXT[] DEFAULT '{}';
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS total_estimated_cost NUMERIC(10,2) DEFAULT 0;
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS cover_image_url TEXT;
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS is_public BOOLEAN DEFAULT false;
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS share_code VARCHAR(64);
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now();
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();
ALTER TABLE public.activities ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE public.activities ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION;
ALTER TABLE public.activities ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;
ALTER TABLE public.activities ADD COLUMN IF NOT EXISTS rating NUMERIC(3,2);
ALTER TABLE public.activities ADD COLUMN IF NOT EXISTS photo_url TEXT;
ALTER TABLE public.activities ADD COLUMN IF NOT EXISTS estimated_cost NUMERIC(10,2) DEFAULT 0;
ALTER TABLE public.activities ADD COLUMN IF NOT EXISTS estimated_duration_mins INT DEFAULT 60;
ALTER TABLE public.activities ADD COLUMN IF NOT EXISTS category VARCHAR(100) DEFAULT 'Sightseeing';

-- RLS and lookup indexes are non-destructive and safe with existing data.
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.itinerary_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS trips_user_id_idx ON public.trips (user_id);
CREATE INDEX IF NOT EXISTS itinerary_days_trip_id_idx ON public.itinerary_days (trip_id);
CREATE INDEX IF NOT EXISTS activities_trip_id_idx ON public.activities (trip_id);
CREATE INDEX IF NOT EXISTS activities_day_id_idx ON public.activities (day_id);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='profiles' AND policyname='Users can read own profile') THEN
    CREATE POLICY "Users can read own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='profiles' AND policyname='Users can insert own profile') THEN
    CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='profiles' AND policyname='Users can update own profile') THEN
    CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='trips' AND policyname='Users can manage their own trips') THEN
    CREATE POLICY "Users can manage their own trips" ON public.trips FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='trips' AND policyname='Public trips viewable by anyone') THEN
    CREATE POLICY "Public trips viewable by anyone" ON public.trips FOR SELECT USING (is_public = true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='itinerary_days' AND policyname='Users can manage itinerary days for their trips') THEN
    CREATE POLICY "Users can manage itinerary days for their trips" ON public.itinerary_days FOR ALL
      USING (EXISTS (SELECT 1 FROM public.trips WHERE trips.id = itinerary_days.trip_id AND trips.user_id = auth.uid()))
      WITH CHECK (EXISTS (SELECT 1 FROM public.trips WHERE trips.id = itinerary_days.trip_id AND trips.user_id = auth.uid()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='activities' AND policyname='Users can manage activities for their trips') THEN
    CREATE POLICY "Users can manage activities for their trips" ON public.activities FOR ALL
      USING (EXISTS (SELECT 1 FROM public.trips WHERE trips.id = activities.trip_id AND trips.user_id = auth.uid()))
      WITH CHECK (EXISTS (SELECT 1 FROM public.trips WHERE trips.id = activities.trip_id AND trips.user_id = auth.uid()));
  END IF;
END $$;

-- These unique indexes are added only if legacy data already satisfies them.
-- If duplicates exist, data is preserved and a NOTICE explains what to clean up first.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relnamespace='public'::regnamespace AND relname='itinerary_days_trip_day_unique') THEN
    IF NOT EXISTS (SELECT 1 FROM public.itinerary_days GROUP BY trip_id, day_number HAVING count(*) > 1) THEN
      ALTER TABLE public.itinerary_days ADD CONSTRAINT itinerary_days_trip_day_unique UNIQUE (trip_id, day_number);
    ELSE RAISE NOTICE 'Skipped itinerary_days_trip_day_unique: duplicate legacy rows exist.'; END IF;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relnamespace='public'::regnamespace AND relname='activities_day_order_unique') THEN
    IF NOT EXISTS (SELECT 1 FROM public.activities GROUP BY day_id, order_index HAVING count(*) > 1) THEN
      ALTER TABLE public.activities ADD CONSTRAINT activities_day_order_unique UNIQUE (day_id, order_index);
    ELSE RAISE NOTICE 'Skipped activities_day_order_unique: duplicate legacy rows exist.'; END IF;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name'), NEW.raw_user_meta_data ->> 'avatar_url')
  ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name), avatar_url = COALESCE(EXCLUDED.avatar_url, public.profiles.avatar_url);
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='auth.users'::regclass AND tgname='on_auth_user_created' AND NOT tgisinternal) THEN
    CREATE TRIGGER on_auth_user_created AFTER INSERT OR UPDATE OF email, raw_user_meta_data ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
  END IF;
END $$;
