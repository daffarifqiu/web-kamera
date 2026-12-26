-- =====================================================================
-- kuma. Workspace V2 Migration (Idempoten & Aman untuk Data Lama)
-- Jalankan di: Supabase Dashboard -> SQL Editor -> New Query -> Run
-- =====================================================================

-- 1. Kolom tambahan pada tabel public.events (kolom lama tetap utuh)
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS pricing_tier_id text,
  ADD COLUMN IF NOT EXISTS album_access_mode text NOT NULL DEFAULT 'scheduled',
  ADD COLUMN IF NOT EXISTS enabled_addons text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS allow_likes boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS custom_logo_url text,
  ADD COLUMN IF NOT EXISTS custom_frame_url text,
  ADD COLUMN IF NOT EXISTS custom_poster_url text,
  ADD COLUMN IF NOT EXISTS tz_offset_minutes integer NOT NULL DEFAULT 420,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'events_album_access_mode_check'
      AND conrelid = 'public.events'::regclass
  ) THEN
    ALTER TABLE public.events
      ADD CONSTRAINT events_album_access_mode_check
      CHECK (album_access_mode IN ('scheduled', 'force_open', 'force_closed'));
  END IF;
END $$;

-- Backfill ringan pricing_tier_id dari package_tier lama (hanya bila kosong)
UPDATE public.events
SET pricing_tier_id = CASE package_tier
  WHEN 'trial_5' THEN 'free-5'
  WHEN 'pax_10' THEN 'kecil-25'
  WHEN 'pax_25' THEN 'kecil-25'
  WHEN 'pax_50' THEN 'kecil-50'
  WHEN 'pax_100' THEN 'acara-100'
  WHEN 'pax_150' THEN 'acara-200'
  WHEN 'pax_200' THEN 'acara-200'
  WHEN 'unlimited' THEN 'acara-500'
  ELSE 'free-5'
END
WHERE pricing_tier_id IS NULL;

-- Index performa dashboard & pencarian pemilik acara
CREATE INDEX IF NOT EXISTS idx_events_owner_id ON public.events (owner_id);
CREATE INDEX IF NOT EXISTS idx_events_owner_email_lower ON public.events (lower(owner_email));
CREATE INDEX IF NOT EXISTS idx_events_event_date ON public.events (event_date);

-- 2. Kolom tambahan pada tabel public.photos (untuk Like & moderasi galeri)
ALTER TABLE public.photos
  ADD COLUMN IF NOT EXISTS likes_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_hidden boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false;

-- 3. Tabel pencatat Like foto (mencegah spam klik ganda)
-- Menggunakan photo_id text agar aman terhadap tipe kolom lama (uuid maupun text)
CREATE TABLE IF NOT EXISTS public.photo_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  photo_id text NOT NULL,
  event_slug text NOT NULL,
  voter_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (photo_id, voter_key)
);

CREATE INDEX IF NOT EXISTS idx_photo_likes_photo_id ON public.photo_likes (photo_id);
CREATE INDEX IF NOT EXISTS idx_photo_likes_event_slug ON public.photo_likes (event_slug);
ALTER TABLE public.photo_likes ENABLE ROW LEVEL SECURITY;

-- 4. Tabel program Ajak Teman (referral)
CREATE TABLE IF NOT EXISTS public.referral_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id text NOT NULL UNIQUE,
  owner_email text NOT NULL,
  code text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_referral_codes_code ON public.referral_codes (code);
ALTER TABLE public.referral_codes ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.referral_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_code text NOT NULL,
  referrer_owner_id text NOT NULL,
  referred_owner_id text NOT NULL UNIQUE,
  referred_email text NOT NULL,
  reward_amount integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT referral_redemptions_status_check
    CHECK (status IN ('pending', 'credited', 'cancelled'))
);

CREATE INDEX IF NOT EXISTS idx_referral_redemptions_referrer
  ON public.referral_redemptions (referrer_owner_id);
ALTER TABLE public.referral_redemptions ENABLE ROW LEVEL SECURITY;