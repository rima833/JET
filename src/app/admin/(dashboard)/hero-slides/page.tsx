import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/auth';
import {
  DEFAULT_HERO_SLIDESHOW_SETTINGS,
  normalizeHeroSlide,
} from '@/lib/data';
import { HeroSlidesManager } from '@/components/admin/HeroSlidesManager';
import type { HeroSlide, HeroSlideshowSettings } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function AdminHeroSlidesPage() {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();

  const [{ data: slidesData }, { data: settingsData }] = await Promise.all([
    supabase
      .from('hero_slides')
      .select('*')
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: true }),
    supabase
      .from('hero_slideshow_settings')
      .select('*')
      .eq('singleton_key', 'default')
      .single(),
  ]);

  const slides: HeroSlide[] = (slidesData || []).map((row) =>
    normalizeHeroSlide(row as Record<string, unknown>)
  );

  const settings: HeroSlideshowSettings = settingsData
    ? {
        ...DEFAULT_HERO_SLIDESHOW_SETTINGS,
        ...(settingsData as Partial<HeroSlideshowSettings>),
        default_overlay_opacity: Number(
          (settingsData as Record<string, unknown>).default_overlay_opacity ??
            0.45
        ),
      }
    : DEFAULT_HERO_SLIDESHOW_SETTINGS;

  return (
    <HeroSlidesManager initialSlides={slides} initialSettings={settings} />
  );
}
