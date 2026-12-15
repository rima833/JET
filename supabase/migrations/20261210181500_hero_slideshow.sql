-- JUPLEX Engineering Technologies - Hero Slideshow & Settings Upgrade
-- Migration 004: hero_slides, hero_slideshow_settings, RLS policies, hero-slides bucket, Realtime

-- 1. hero_slides table
CREATE TABLE IF NOT EXISTS public.hero_slides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL DEFAULT '',
  subtitle text,
  description text,
  image_url text NOT NULL,
  mobile_image_url text,
  storage_path text,
  mobile_storage_path text,
  alt_text text NOT NULL DEFAULT 'JUPLEX Engineering Technologies showcase',
  button_text text,
  button_url text,
  transition_style text NOT NULL DEFAULT 'inherit' CHECK (
    transition_style IN ('inherit', 'crossfade', 'slide', 'zoom', 'cinematic', 'ken-burns')
  ),
  image_fit text NOT NULL DEFAULT 'cover' CHECK (image_fit IN ('cover', 'contain')),
  image_position text NOT NULL DEFAULT 'center',
  tablet_image_position text,
  mobile_image_position text,
  overlay_style text NOT NULL DEFAULT 'gradient' CHECK (
    overlay_style IN ('none', 'light', 'dark', 'gradient')
  ),
  overlay_opacity numeric(3, 2) NOT NULL DEFAULT 0.45 CHECK (
    overlay_opacity >= 0 AND overlay_opacity <= 0.95
  ),
  text_alignment text NOT NULL DEFAULT 'left' CHECK (
    text_alignment IN ('left', 'center', 'right')
  ),
  show_title boolean NOT NULL DEFAULT true,
  show_description boolean NOT NULL DEFAULT true,
  show_button boolean NOT NULL DEFAULT true,
  is_featured boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  is_published boolean NOT NULL DEFAULT false,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hero_slides_schedule_check CHECK (
    starts_at IS NULL OR ends_at IS NULL OR ends_at > starts_at
  )
);

CREATE INDEX IF NOT EXISTS idx_hero_slides_public_order
  ON public.hero_slides(is_published, is_active, display_order, created_at);
CREATE INDEX IF NOT EXISTS idx_hero_slides_schedule
  ON public.hero_slides(starts_at, ends_at);

CREATE OR REPLACE TRIGGER set_hero_slides_updated_at
  BEFORE UPDATE ON public.hero_slides
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 2. hero_slideshow_settings table (single controlled row)
CREATE TABLE IF NOT EXISTS public.hero_slideshow_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton_key text NOT NULL UNIQUE DEFAULT 'default' CHECK (singleton_key = 'default'),
  slideshow_enabled boolean NOT NULL DEFAULT true,
  autoplay_enabled boolean NOT NULL DEFAULT true,
  default_slide_duration integer NOT NULL DEFAULT 5000 CHECK (
    default_slide_duration BETWEEN 1500 AND 60000
  ),
  transition_duration integer NOT NULL DEFAULT 700 CHECK (
    transition_duration BETWEEN 200 AND 3000
  ),
  default_transition text NOT NULL DEFAULT 'crossfade' CHECK (
    default_transition IN ('crossfade', 'slide', 'zoom', 'cinematic', 'ken-burns')
  ),
  default_image_fit text NOT NULL DEFAULT 'cover' CHECK (
    default_image_fit IN ('cover', 'contain')
  ),
  default_image_position text NOT NULL DEFAULT 'center',
  default_overlay_style text NOT NULL DEFAULT 'gradient' CHECK (
    default_overlay_style IN ('none', 'light', 'dark', 'gradient')
  ),
  default_overlay_opacity numeric(3, 2) NOT NULL DEFAULT 0.45 CHECK (
    default_overlay_opacity >= 0 AND default_overlay_opacity <= 0.95
  ),
  show_navigation boolean NOT NULL DEFAULT true,
  show_indicators boolean NOT NULL DEFAULT true,
  pause_on_hover boolean NOT NULL DEFAULT true,
  pause_when_hidden boolean NOT NULL DEFAULT true,
  enable_ken_burns boolean NOT NULL DEFAULT false,
  respect_reduced_motion boolean NOT NULL DEFAULT true,
  show_titles boolean NOT NULL DEFAULT true,
  show_descriptions boolean NOT NULL DEFAULT true,
  show_buttons boolean NOT NULL DEFAULT true,
  text_alignment text NOT NULL DEFAULT 'left' CHECK (
    text_alignment IN ('left', 'center', 'right')
  ),
  desktop_image_fit text NOT NULL DEFAULT 'cover' CHECK (desktop_image_fit IN ('cover', 'contain')),
  tablet_image_fit text NOT NULL DEFAULT 'cover' CHECK (tablet_image_fit IN ('cover', 'contain')),
  mobile_image_fit text NOT NULL DEFAULT 'cover' CHECK (mobile_image_fit IN ('cover', 'contain')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE TRIGGER set_hero_slideshow_settings_updated_at
  BEFORE UPDATE ON public.hero_slideshow_settings
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 3. Enable RLS and configure least-privilege grants
ALTER TABLE public.hero_slides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hero_slideshow_settings ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.hero_slides, public.hero_slideshow_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.hero_slides, public.hero_slideshow_settings TO authenticated;

-- 4. RLS Policies for hero_slides
CREATE POLICY "Public can read active published hero slides"
  ON public.hero_slides FOR SELECT
  TO anon
  USING (
    is_published = true
    AND is_active = true
    AND (starts_at IS NULL OR starts_at <= now())
    AND (ends_at IS NULL OR ends_at >= now())
  );

CREATE POLICY "Authenticated users read public slides or admins read all"
  ON public.hero_slides FOR SELECT
  TO authenticated
  USING (
    (SELECT private.is_admin())
    OR (
      is_published = true
      AND is_active = true
      AND (starts_at IS NULL OR starts_at <= now())
      AND (ends_at IS NULL OR ends_at >= now())
    )
  );

CREATE POLICY "Admins can create hero slides"
  ON public.hero_slides FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "Admins can update hero slides"
  ON public.hero_slides FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "Admins can delete hero slides"
  ON public.hero_slides FOR DELETE
  TO authenticated
  USING ((SELECT private.is_admin()));

-- 5. RLS Policies for hero_slideshow_settings
CREATE POLICY "Public can read slideshow settings"
  ON public.hero_slideshow_settings FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Admins can insert slideshow settings"
  ON public.hero_slideshow_settings FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "Admins can update slideshow settings"
  ON public.hero_slideshow_settings FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "Admins can delete slideshow settings"
  ON public.hero_slideshow_settings FOR DELETE
  TO authenticated
  USING ((SELECT private.is_admin()));

-- 6. Storage bucket: hero-slides
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'hero-slides',
  'hero-slides',
  true,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "Public read for hero-slides bucket"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'hero-slides');

CREATE POLICY "Admins upload to hero-slides bucket"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'hero-slides'
    AND (SELECT private.is_admin())
  );

CREATE POLICY "Admins update hero-slides bucket"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'hero-slides'
    AND (SELECT private.is_admin())
  )
  WITH CHECK (
    bucket_id = 'hero-slides'
    AND (SELECT private.is_admin())
  );

CREATE POLICY "Admins delete from hero-slides bucket"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'hero-slides'
    AND (SELECT private.is_admin())
  );

-- 7. Seed default slideshow settings row and initial showcase slides
INSERT INTO public.hero_slideshow_settings (singleton_key)
VALUES ('default')
ON CONFLICT (singleton_key) DO NOTHING;

INSERT INTO public.hero_slides (
  title,
  subtitle,
  description,
  image_url,
  alt_text,
  button_text,
  button_url,
  transition_style,
  image_fit,
  image_position,
  overlay_style,
  overlay_opacity,
  text_alignment,
  is_featured,
  display_order,
  is_active,
  is_published
)
SELECT * FROM (
  VALUES
    (
      'Engineering & Digital Innovation',
      'JUPLEX Abuja Studio',
      'Integrated IT infrastructure, commercial print customisation, and custom web engineering under one accountable roof.',
      '/images/hero-engineering.svg',
      'JUPLEX Engineering Technologies multidisciplinary workstation and print innovation showcase',
      'Explore Services',
      '/services',
      'inherit',
      'cover',
      'center',
      'gradient',
      0.40::numeric(3,2),
      'left',
      true,
      1,
      true,
      true
    ),
    (
      'Precision Computer Diagnostics & IT Support',
      'Technology & IT Division',
      'Component-level laptop and desktop repairs, SSD upgrades, and dependable office IT support across Abuja.',
      '/images/service-it.svg',
      'Computer hardware diagnostics and IT maintenance engineering visual',
      'IT Services',
      '/services/computer-repair-and-maintenance',
      'inherit',
      'cover',
      'center',
      'gradient',
      0.45::numeric(3,2),
      'left',
      false,
      2,
      true,
      true
    ),
    (
      'DTF Printing, Apparel & Large-Format Signage',
      'Printing & Customisation',
      'Wash-durable DTF garment transfers, custom team jerseys, corporate souvenirs, flyers, and outdoor banners.',
      '/images/service-printing.svg',
      'Direct-to-film printing, custom jerseys, and large-format commercial print showcase',
      'Printing Services',
      '/services/dtf-printing-and-apparel-customisation',
      'inherit',
      'cover',
      'center',
      'gradient',
      0.45::numeric(3,2),
      'left',
      false,
      3,
      true,
      true
    ),
    (
      'Modern Websites & Custom Web Applications',
      'Digital Development',
      'Fast, secure, database-backed corporate platforms and tailored business applications engineered for growth.',
      '/images/service-digital.svg',
      'Full-stack web application and responsive digital platform engineering showcase',
      'Request a Quote',
      '/request-quote',
      'inherit',
      'cover',
      'center',
      'gradient',
      0.45::numeric(3,2),
      'left',
      false,
      4,
      true,
      true
    )
) AS v(
  title, subtitle, description, image_url, alt_text, button_text, button_url,
  transition_style, image_fit, image_position, overlay_style, overlay_opacity,
  text_alignment, is_featured, display_order, is_active, is_published
)
WHERE NOT EXISTS (SELECT 1 FROM public.hero_slides LIMIT 1);

-- 8. Enable Supabase Realtime on hero_slides and hero_slideshow_settings
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'hero_slides'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.hero_slides;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'hero_slideshow_settings'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.hero_slideshow_settings;
  END IF;
END;
$$;
