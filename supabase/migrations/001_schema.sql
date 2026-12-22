-- UniMarket Schema Migration 001
-- Complete Postgres schema for Supabase.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Universities
CREATE TABLE IF NOT EXISTS public.universities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  short_name text NOT NULL UNIQUE,
  city text NOT NULL DEFAULT 'Bakı',
  email_domains text[] NOT NULL DEFAULT '{}'::text[],
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Profiles (1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  first_name text NOT NULL,
  avatar_url text,
  university_id uuid REFERENCES public.universities(id) ON DELETE SET NULL,
  verification_status text NOT NULL DEFAULT 'none'
    CHECK (verification_status IN ('none', 'pending', 'verified', 'rejected')),
  role text NOT NULL DEFAULT 'user'
    CHECK (role IN ('user', 'admin')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Categories
CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name_az text NOT NULL,
  name_en text NOT NULL,
  slug text NOT NULL UNIQUE,
  icon text NOT NULL DEFAULT 'tag'
);

-- 4. Listings
-- seller_id is nullable ONLY for demo seed rows (is_demo = true) so seed data
-- never needs fake auth.users accounts.
CREATE TABLE IF NOT EXISTS public.listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  university_id uuid NOT NULL REFERENCES public.universities(id) ON DELETE RESTRICT,
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 120),
  description text NOT NULL CHECK (char_length(trim(description)) BETWEEN 5 AND 3000),
  listing_type text NOT NULL CHECK (listing_type IN ('sale', 'rent')),
  price_azn numeric(10, 2) NOT NULL CHECK (price_azn >= 0 AND price_azn <= 100000),
  rent_period text CHECK (rent_period IN ('month', 'term')),
  condition text NOT NULL CHECK (condition IN ('new', 'like_new', 'good', 'used')),
  course text,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'reserved', 'closed', 'hidden')),
  is_demo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT listings_seller_required_for_real CHECK (is_demo = true OR seller_id IS NOT NULL),
  CONSTRAINT listings_rent_period_check CHECK (
    (listing_type = 'rent' AND rent_period IS NOT NULL)
    OR (listing_type = 'sale' AND rent_period IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_listings_status_created ON public.listings (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_listings_university ON public.listings (university_id);
CREATE INDEX IF NOT EXISTS idx_listings_category ON public.listings (category_id);
CREATE INDEX IF NOT EXISTS idx_listings_seller ON public.listings (seller_id);
CREATE INDEX IF NOT EXISTS idx_listings_price ON public.listings (price_azn);

-- 5. Listing Images
CREATE TABLE IF NOT EXISTS public.listing_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  url text NOT NULL,
  position integer NOT NULL DEFAULT 0 CHECK (position >= 0 AND position < 5)
);

CREATE INDEX IF NOT EXISTS idx_listing_images_listing ON public.listing_images (listing_id, position);

-- 6. Favorites
CREATE TABLE IF NOT EXISTS public.favorites (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, listing_id)
);

-- 7. Conversations
CREATE TABLE IF NOT EXISTS public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  buyer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT conversations_no_self CHECK (buyer_id <> seller_id),
  CONSTRAINT conversations_unique_buyer_listing UNIQUE (listing_id, buyer_id)
);

CREATE INDEX IF NOT EXISTS idx_conversations_buyer ON public.conversations (buyer_id);
CREATE INDEX IF NOT EXISTS idx_conversations_seller ON public.conversations (seller_id);

-- 8. Messages
CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_created ON public.messages (conversation_id, created_at ASC);

-- 9. Verification Requests (no ID/passport/student card images stored)
CREATE TABLE IF NOT EXISTS public.verification_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  university_id uuid NOT NULL REFERENCES public.universities(id) ON DELETE RESTRICT,
  method text NOT NULL CHECK (method IN ('email', 'manual')),
  note text,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_verification_requests_status ON public.verification_requests (status, created_at DESC);

-- 10. Reports
CREATE TABLE IF NOT EXISTS public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason text NOT NULL,
  details text,
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'reviewed', 'dismissed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reports_status ON public.reports (status, created_at DESC);

-- Public-safe profile view: exposes ONLY first_name, avatar_url, university_id, and verified badge.
-- Emails, roles, and private data are never exposed to visitors.
CREATE OR REPLACE VIEW public.public_profiles AS
SELECT
  id,
  first_name,
  avatar_url,
  university_id,
  (verification_status = 'verified') AS is_verified
FROM public.profiles;

GRANT SELECT ON public.public_profiles TO anon, authenticated;

-- Auto-update updated_at on listings
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_listings_updated_at ON public.listings;
CREATE TRIGGER trg_listings_updated_at
  BEFORE UPDATE ON public.listings
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();
