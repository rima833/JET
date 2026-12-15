import { describe, it, expect } from 'vitest';
import {
  DEFAULT_HERO_SLIDESHOW_SETTINGS,
  normalizeHeroSlide,
} from '@/lib/data';

describe('Hero Slideshow Data Normalization & Defaults', () => {
  it('provides safe default slideshow settings', () => {
    expect(DEFAULT_HERO_SLIDESHOW_SETTINGS.slideshow_enabled).toBe(true);
    expect(DEFAULT_HERO_SLIDESHOW_SETTINGS.autoplay_enabled).toBe(true);
    expect(DEFAULT_HERO_SLIDESHOW_SETTINGS.default_slide_duration).toBe(5000);
    expect(DEFAULT_HERO_SLIDESHOW_SETTINGS.respect_reduced_motion).toBe(true);
  });

  it('normalizes Supabase hero_slides rows cleanly with defaults', () => {
    const slide = normalizeHeroSlide({
      id: '11111111-1111-1111-1111-111111111111',
      title: 'DTF Printing Studio',
      image_url: 'https://ebvlwhturuwkliiiqjnw.supabase.co/storage/v1/object/public/hero-slides/desktop/sample.webp',
      overlay_opacity: '0.50',
      display_order: '2',
      is_active: true,
      is_published: true,
      created_at: '2026-12-10T18:00:00Z',
      updated_at: '2026-12-10T18:00:00Z',
    });

    expect(slide.overlay_opacity).toBe(0.5);
    expect(slide.display_order).toBe(2);
    expect(slide.image_fit).toBe('cover');
    expect(slide.image_position).toBe('center');
    expect(slide.transition_style).toBe('inherit');
    expect(slide.alt_text).toBe('JUPLEX Engineering Technologies showcase');
  });
});
