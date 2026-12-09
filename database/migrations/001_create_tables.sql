-- FINDORA Migration 001: Core Tables, Triggers, Constraints & Indexes
-- Run this FIRST in the Supabase SQL Editor.

-- Ensure UUID generation helper is available
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. Shared updated_at trigger helper
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 2. Profiles Table (synced automatically from auth.users)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text,
  email text,
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Automatically create a profile row whenever a new user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', split_part(NEW.email, '@', 1)),
    NEW.email,
    NEW.raw_user_meta_data ->> 'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Backfill profiles for any users who signed up before running this migration
INSERT INTO public.profiles (id, full_name, email, avatar_url)
SELECT
  id,
  COALESCE(raw_user_meta_data ->> 'full_name', split_part(email, '@', 1)),
  email,
  raw_user_meta_data ->> 'avatar_url'
FROM auth.users
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- 3. Items Table (Safe public Lost & Found fields only; no private verification info)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('lost', 'found')),
  title text NOT NULL CHECK (char_length(trim(title)) >= 2),
  description text NOT NULL DEFAULT '',
  category text NOT NULL CHECK (
    category IN (
      'Electronics',
      'Wallets & IDs',
      'Keys',
      'Bags & Backpacks',
      'Clothing & Accessories',
      'Bottles & Gear',
      'Books & Stationery',
      'Jewelry',
      'Other'
    )
  ),
  color text,
  brand text,
  distinctive_features text,
  location_name text NOT NULL CHECK (char_length(trim(location_name)) >= 2),
  event_date date NOT NULL DEFAULT CURRENT_DATE,
  image_url text,
  ai_tags text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'claimed', 'returned')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Ensure column/constraint compatibility if items table existed from an earlier draft
ALTER TABLE public.items
  ADD COLUMN IF NOT EXISTS distinctive_features text;

ALTER TABLE public.items
  DROP CONSTRAINT IF EXISTS items_status_check;

UPDATE public.items SET status = 'active' WHERE status = 'open';
UPDATE public.items SET status = 'claimed' WHERE status = 'matched';

ALTER TABLE public.items
  ALTER COLUMN status SET DEFAULT 'active';

ALTER TABLE public.items
  ADD CONSTRAINT items_status_check CHECK (status IN ('active', 'claimed', 'returned'));

DROP TRIGGER IF EXISTS trg_items_updated_at ON public.items;
CREATE TRIGGER trg_items_updated_at
  BEFORE UPDATE ON public.items
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_items_status ON public.items (status);
CREATE INDEX IF NOT EXISTS idx_items_type_status ON public.items (type, status);
CREATE INDEX IF NOT EXISTS idx_items_category ON public.items (category);
CREATE INDEX IF NOT EXISTS idx_items_user_id ON public.items (user_id);
CREATE INDEX IF NOT EXISTS idx_items_event_date ON public.items (event_date DESC);
CREATE INDEX IF NOT EXISTS idx_items_created_at ON public.items (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_items_ai_tags ON public.items USING gin (ai_tags);

-- ============================================================================
-- 4. Item Verifications Table (Owner-only private clues, isolated from public items)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.item_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL UNIQUE REFERENCES public.items(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  private_verification_detail text NOT NULL CHECK (char_length(trim(private_verification_detail)) >= 2),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_item_verifications_updated_at ON public.item_verifications;
CREATE TRIGGER trg_item_verifications_updated_at
  BEFORE UPDATE ON public.item_verifications
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_item_verifications_owner_id ON public.item_verifications (owner_id);

-- ============================================================================
-- 5. Claims Table (Private claimant verification answers & review status)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  claimant_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message text NOT NULL CHECK (char_length(trim(message)) >= 2),
  verification_answer text NOT NULL CHECK (char_length(trim(verification_answer)) >= 2),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_claim_per_user_item UNIQUE (item_id, claimant_id)
);

DROP TRIGGER IF EXISTS trg_claims_updated_at ON public.claims;
CREATE TRIGGER trg_claims_updated_at
  BEFORE UPDATE ON public.claims
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_claims_item_id ON public.claims (item_id);
CREATE INDEX IF NOT EXISTS idx_claims_claimant_id ON public.claims (claimant_id);
CREATE INDEX IF NOT EXISTS idx_claims_status ON public.claims (status);

-- ============================================================================
-- 6. Matches Table (AI Detective Lost <-> Found pairings for Stage 4)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lost_item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  found_item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  confidence_score integer NOT NULL CHECK (confidence_score >= 0 AND confidence_score <= 100),
  ai_reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_distinct_match_items CHECK (lost_item_id <> found_item_id),
  CONSTRAINT uq_lost_found_pair UNIQUE (lost_item_id, found_item_id)
);

CREATE INDEX IF NOT EXISTS idx_matches_lost_item ON public.matches (lost_item_id);
CREATE INDEX IF NOT EXISTS idx_matches_found_item ON public.matches (found_item_id);
CREATE INDEX IF NOT EXISTS idx_matches_score ON public.matches (confidence_score DESC);
