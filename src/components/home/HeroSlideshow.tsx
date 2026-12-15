'use client';

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import type {
  HeroSlide,
  HeroSlideshowSettings,
  SlideTransitionStyle,
} from '@/types/database';

const FALLBACK_IMAGE = '/images/hero-engineering.svg';
const FALLBACK_ALT =
  'JUPLEX Engineering Technologies workstations, IT diagnostics, colour print systems, and digital development';

interface HeroSlideshowProps {
  initialSlides: HeroSlide[];
  initialSettings: HeroSlideshowSettings;
}

type ViewportTier = 'desktop' | 'tablet' | 'mobile';

function isWithinSchedule(slide: HeroSlide): boolean {
  const now = Date.now();
  if (slide.starts_at && new Date(slide.starts_at).getTime() > now) return false;
  if (slide.ends_at && new Date(slide.ends_at).getTime() < now) return false;
  return true;
}

function getTransitionVariants(
  style: SlideTransitionStyle,
  direction: number,
  reducedMotion: boolean
) {
  if (reducedMotion) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1 },
      exit: { opacity: 0 },
    };
  }

  switch (style) {
    case 'slide':
      return {
        initial: { opacity: 0.25, x: direction >= 0 ? '8%' : '-8%' },
        animate: { opacity: 1, x: '0%' },
        exit: { opacity: 0.25, x: direction >= 0 ? '-8%' : '8%' },
      };
    case 'zoom':
      return {
        initial: { opacity: 0, scale: 1.07 },
        animate: { opacity: 1, scale: 1 },
        exit: { opacity: 0, scale: 0.97 },
      };
    case 'cinematic':
      return {
        initial: { opacity: 0, scale: 1.045, x: direction >= 0 ? '2%' : '-2%' },
        animate: { opacity: 1, scale: 1, x: '0%' },
        exit: { opacity: 0, scale: 0.99 },
      };
    case 'ken-burns':
      return {
        initial: { opacity: 0, scale: 1 },
        animate: { opacity: 1, scale: 1 },
        exit: { opacity: 0 },
      };
    case 'crossfade':
    default:
      return {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        exit: { opacity: 0 },
      };
  }
}

export function HeroSlideshow({
  initialSlides,
  initialSettings,
}: HeroSlideshowProps) {
  const prefersReducedMotion = useReducedMotion();
  const [slides, setSlides] = useState<HeroSlide[]>(initialSlides);
  const [settings, setSettings] = useState<HeroSlideshowSettings>(initialSettings);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [isPausedByUser, setIsPausedByUser] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isTabHidden, setIsTabHidden] = useState(false);
  const [firstImageLoaded, setFirstImageLoaded] = useState(false);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const [viewport, setViewport] = useState<ViewportTier>('desktop');
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  // Filter active, published, scheduled slides
  const activeSlides = useMemo(() => {
    const valid = slides
      .filter((s) => s.is_published && s.is_active && isWithinSchedule(s))
      .sort((a, b) => a.display_order - b.display_order);

    if (!settings.slideshow_enabled) {
      const featured = valid.find((s) => s.is_featured) || valid[0];
      return featured ? [featured] : [];
    }
    return valid;
  }, [slides, settings.slideshow_enabled]);

  // Keep index safely within bounds when slides change via Realtime
  useEffect(() => {
    if (activeSlides.length === 0) {
      setCurrentIndex(0);
    } else if (currentIndex >= activeSlides.length) {
      setCurrentIndex(0);
    }
  }, [activeSlides.length, currentIndex]);

  // Responsive viewport tier detection (post-hydration to avoid SSR mismatch)
  useEffect(() => {
    const updateTier = () => {
      const w = window.innerWidth;
      if (w < 640) setViewport('mobile');
      else if (w < 1024) setViewport('tablet');
      else setViewport('desktop');
    };
    updateTier();
    window.addEventListener('resize', updateTier, { passive: true });
    return () => window.removeEventListener('resize', updateTier);
  }, []);

  // Tab visibility tracking
  useEffect(() => {
    const onVisibility = () => setIsTabHidden(document.hidden);
    onVisibility();
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // Live Supabase Realtime sync so admin edits, publishes, reorders, and settings reflect live
  useEffect(() => {
    const supabase = createClient();

    const refetchSlides = async () => {
      const { data } = await supabase
        .from('hero_slides')
        .select('*')
        .eq('is_published', true)
        .eq('is_active', true)
        .order('display_order', { ascending: true })
        .order('created_at', { ascending: true });
      if (data) {
        setSlides(
          data.map((r) => ({
            ...(r as HeroSlide),
            overlay_opacity: Number(r.overlay_opacity ?? 0.45),
          }))
        );
      }
    };

    const refetchSettings = async () => {
      const { data } = await supabase
        .from('hero_slideshow_settings')
        .select('*')
        .eq('singleton_key', 'default')
        .single();
      if (data) {
        setSettings((prev) => ({
          ...prev,
          ...(data as Partial<HeroSlideshowSettings>),
          default_overlay_opacity: Number(
            (data as Record<string, unknown>).default_overlay_opacity ?? 0.45
          ),
        }));
      }
    };

    const channel = supabase
      .channel('juplex-public-hero-slideshow')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'hero_slides' },
        () => {
          void refetchSlides();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'hero_slideshow_settings' },
        () => {
          void refetchSettings();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const reducedMotion = Boolean(
    settings.respect_reduced_motion && prefersReducedMotion
  );

  const canRotate =
    settings.slideshow_enabled &&
    activeSlides.length > 1;

  const isAutoPlaying =
    canRotate &&
    settings.autoplay_enabled &&
    !isPausedByUser &&
    !(settings.pause_on_hover && isHovered) &&
    !(settings.pause_when_hidden && isTabHidden);

  const goNext = useCallback(() => {
    if (activeSlides.length <= 1) return;
    setDirection(1);
    setCurrentIndex((prev) => (prev + 1) % activeSlides.length);
  }, [activeSlides.length]);

  const goPrev = useCallback(() => {
    if (activeSlides.length <= 1) return;
    setDirection(-1);
    setCurrentIndex((prev) =>
      prev === 0 ? activeSlides.length - 1 : prev - 1
    );
  }, [activeSlides.length]);

  const goTo = useCallback(
    (idx: number) => {
      if (idx === currentIndex || idx < 0 || idx >= activeSlides.length) return;
      setDirection(idx > currentIndex ? 1 : -1);
      setCurrentIndex(idx);
    },
    [currentIndex, activeSlides.length]
  );

  // Continuous infinite autoplay timer
  useEffect(() => {
    if (!isAutoPlaying) return;
    const durationMs = Math.max(1500, settings.default_slide_duration || 5000);
    const timer = window.setTimeout(goNext, durationMs);
    return () => window.clearTimeout(timer);
  }, [isAutoPlaying, currentIndex, settings.default_slide_duration, goNext]);

  // Intelligent preloading of ONLY the next slide image
  useEffect(() => {
    if (activeSlides.length <= 1 || !firstImageLoaded) return;
    const nextSlide = activeSlides[(currentIndex + 1) % activeSlides.length];
    if (!nextSlide) return;
    const nextUrl =
      viewport === 'mobile' && nextSlide.mobile_image_url
        ? nextSlide.mobile_image_url
        : nextSlide.image_url;
    if (!nextUrl || nextUrl.endsWith('.svg')) return;
    const preloader = new window.Image();
    preloader.src = nextUrl;
  }, [activeSlides, currentIndex, firstImageLoaded, viewport]);

  const currentSlide = activeSlides[currentIndex] || null;

  // Resolve image source, fit, focal point, overlay, and transition style
  const rawImageSrc = currentSlide
    ? viewport === 'mobile' && currentSlide.mobile_image_url
      ? currentSlide.mobile_image_url
      : currentSlide.image_url
    : FALLBACK_IMAGE;

  const imageSrc = failedUrls[rawImageSrc] ? FALLBACK_IMAGE : rawImageSrc;
  const isSvg = imageSrc.toLowerCase().endsWith('.svg');

  const resolvedFit = currentSlide
    ? viewport === 'mobile'
      ? settings.mobile_image_fit || currentSlide.image_fit
      : viewport === 'tablet'
        ? settings.tablet_image_fit || currentSlide.image_fit
        : settings.desktop_image_fit || currentSlide.image_fit
    : 'cover';

  const resolvedPosition = currentSlide
    ? (viewport === 'mobile' && currentSlide.mobile_image_position) ||
      (viewport === 'tablet' && currentSlide.tablet_image_position) ||
      currentSlide.image_position ||
      settings.default_image_position ||
      'center'
    : 'center';

  const resolvedTransition: SlideTransitionStyle = currentSlide
    ? currentSlide.transition_style === 'inherit'
      ? settings.default_transition
      : currentSlide.transition_style
    : 'crossfade';

  const useKenBurns =
    !reducedMotion &&
    (resolvedTransition === 'ken-burns' || settings.enable_ken_burns);

  const transitionSeconds = reducedMotion
    ? 0.2
    : Math.min(3, Math.max(0.2, (settings.transition_duration || 700) / 1000));

  const overlayStyle = currentSlide
    ? currentSlide.overlay_style
    : settings.default_overlay_style;
  const overlayOpacity = currentSlide
    ? Number(currentSlide.overlay_opacity ?? settings.default_overlay_opacity)
    : settings.default_overlay_opacity;

  const showTitle =
    Boolean(currentSlide?.title) &&
    settings.show_titles &&
    Boolean(currentSlide?.show_title);
  const showDescription =
    Boolean(currentSlide?.description || currentSlide?.subtitle) &&
    settings.show_descriptions &&
    Boolean(currentSlide?.show_description);
  const showButton =
    Boolean(currentSlide?.button_text && currentSlide?.button_url) &&
    settings.show_buttons &&
    Boolean(currentSlide?.show_button);
  const hasCaption = showTitle || showDescription || showButton;

  const alignClass =
    (currentSlide?.text_alignment || settings.text_alignment) === 'center'
      ? 'items-center text-center'
      : (currentSlide?.text_alignment || settings.text_alignment) === 'right'
        ? 'items-end text-right'
        : 'items-start text-left';

  const variants = getTransitionVariants(
    resolvedTransition,
    direction,
    reducedMotion
  );

  // Touch swipe handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
    touchStartY.current = e.touches[0]?.clientY ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const endY = e.changedTouches[0]?.clientY ?? touchStartY.current;
    const dx = endX - touchStartX.current;
    const dy = endY - touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;

    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!canRotate) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      goNext();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goPrev();
    } else if (e.key === ' ') {
      e.preventDefault();
      setIsPausedByUser((p) => !p);
    }
  };

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="JUPLEX Engineering Technologies Featured Showcase"
      tabIndex={canRotate ? 0 : -1}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="group/hero relative aspect-[10/7] w-full overflow-hidden rounded-xl bg-navy-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
    >
      {/* Initial lightweight skeleton before first slide finishes loading */}
      {!firstImageLoaded && (
        <div
          className="absolute inset-0 z-10 flex items-center justify-center bg-gradient-to-br from-navy-950 via-navy-900 to-royal-900/40"
          aria-hidden="true"
        >
          <div className="h-10 w-10 animate-pulse rounded-full border-2 border-royal-500/40 border-t-gold-400" />
        </div>
      )}

      {/* Animated Slide Stage (fixed aspect-[10/7], zero layout shift) */}
      <AnimatePresence initial={false} mode="sync">
        <motion.div
          key={currentSlide ? `${currentSlide.id}-${imageSrc}` : 'fallback'}
          initial={variants.initial}
          animate={variants.animate}
          exit={variants.exit}
          transition={{
            duration: transitionSeconds,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="absolute inset-0 will-change-transform"
        >
          <motion.div
            initial={useKenBurns ? { scale: 1 } : false}
            animate={useKenBurns ? { scale: 1.07 } : { scale: 1 }}
            transition={
              useKenBurns
                ? {
                    duration: Math.max(
                      3,
                      (settings.default_slide_duration || 5000) / 1000
                    ),
                    ease: 'linear',
                  }
                : { duration: 0.2 }
            }
            className="relative h-full w-full"
          >
            <Image
              src={imageSrc}
              alt={currentSlide?.alt_text || FALLBACK_ALT}
              fill
              priority={currentIndex === 0}
              unoptimized={isSvg}
              sizes="(max-width: 1024px) 100vw, 50vw"
              onLoad={() => setFirstImageLoaded(true)}
              onError={() => {
                setFirstImageLoaded(true);
                if (rawImageSrc !== FALLBACK_IMAGE) {
                  setFailedUrls((prev) => ({ ...prev, [rawImageSrc]: true }));
                }
              }}
              style={{
                objectFit: resolvedFit,
                objectPosition: resolvedPosition,
              }}
              className="select-none"
            />
          </motion.div>

          {/* Configurable Image Overlay */}
          {overlayStyle !== 'none' && (
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  overlayStyle === 'light'
                    ? `rgba(255, 255, 255, ${overlayOpacity})`
                    : overlayStyle === 'dark'
                      ? `rgba(6, 13, 27, ${overlayOpacity})`
                      : `linear-gradient(180deg, rgba(6,13,27,${Math.max(0.05, overlayOpacity * 0.25)}) 0%, rgba(6,13,27,${Math.min(0.92, overlayOpacity * 1.35)}) 100%)`,
              }}
              aria-hidden="true"
            />
          )}

          {/* Optional Slide Text Caption & CTA */}
          {hasCaption && currentSlide && (
            <div
              className={cn(
                'pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col justify-end p-4 pb-10 sm:p-5 sm:pb-11',
                alignClass
              )}
            >
              {currentSlide.subtitle && showDescription && (
                <span className="mb-1 inline-block rounded-full border border-gold-400/35 bg-navy-950/70 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-gold-400 backdrop-blur-xs">
                  {currentSlide.subtitle}
                </span>
              )}
              {showTitle && (
                <h2 className="max-w-md font-display text-base font-bold leading-snug text-white drop-shadow-xs sm:text-lg">
                  {currentSlide.title}
                </h2>
              )}
              {currentSlide.description && showDescription && (
                <p className="mt-1 line-clamp-2 max-w-md text-xs leading-relaxed text-slate-200/95">
                  {currentSlide.description}
                </p>
              )}
              {showButton && currentSlide.button_text && currentSlide.button_url && (
                <Link
                  href={currentSlide.button_url}
                  className="pointer-events-auto mt-2.5 inline-flex items-center gap-1 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-royal-600"
                >
                  {currentSlide.button_text}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Manual Prev / Next Arrows */}
      {canRotate && settings.show_navigation && (
        <>
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous slide"
            className="absolute top-1/2 left-2.5 z-20 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-navy-950/65 text-white opacity-85 backdrop-blur-sm transition-all hover:bg-royal-600 hover:opacity-100 sm:opacity-0 sm:group-hover/hero:opacity-100 sm:focus-visible:opacity-100 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next slide"
            className="absolute top-1/2 right-2.5 z-20 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-navy-950/65 text-white opacity-85 backdrop-blur-sm transition-all hover:bg-royal-600 hover:opacity-100 sm:opacity-0 sm:group-hover/hero:opacity-100 sm:focus-visible:opacity-100 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </>
      )}

      {/* Top-Right Pause/Resume & Slide Counter Pill */}
      {canRotate && (
        <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
          {settings.autoplay_enabled && (
            <button
              type="button"
              onClick={() => setIsPausedByUser((prev) => !prev)}
              aria-label={isPausedByUser ? 'Resume slideshow' : 'Pause slideshow'}
              title={isPausedByUser ? 'Resume slideshow' : 'Pause slideshow'}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/20 bg-navy-950/70 text-white backdrop-blur-sm transition-colors hover:bg-royal-600 cursor-pointer"
            >
              {isPausedByUser ? (
                <Play className="h-3 w-3 fill-current" />
              ) : (
                <Pause className="h-3 w-3" />
              )}
            </button>
          )}
          <span className="rounded-full border border-white/15 bg-navy-950/70 px-2 py-0.5 font-mono text-[10px] font-medium text-slate-200 backdrop-blur-sm">
            {currentIndex + 1}/{activeSlides.length}
          </span>
        </div>
      )}

      {/* Pagination Indicators */}
      {canRotate && settings.show_indicators && (
        <div
          className="absolute inset-x-0 bottom-2.5 z-20 flex items-center justify-center gap-1.5"
          role="tablist"
          aria-label="Slide pagination"
        >
          {activeSlides.map((slide, idx) => {
            const active = idx === currentIndex;
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`Go to slide ${idx + 1}: ${slide.title || 'Showcase'}`}
                onClick={() => goTo(idx)}
                className={cn(
                  'h-1.5 rounded-full transition-all duration-300 cursor-pointer',
                  active
                    ? 'w-6 bg-gold-400'
                    : 'w-1.5 bg-white/45 hover:bg-white/80'
                )}
              />
            );
          })}
        </div>
      )}

      {/* Subtle Bottom Autoplay Progress Hairline */}
      {isAutoPlaying && !reducedMotion && (
        <motion.div
          key={`progress-${currentIndex}-${settings.default_slide_duration}`}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{
            duration: (settings.default_slide_duration || 5000) / 1000,
            ease: 'linear',
          }}
          style={{ transformOrigin: 'left' }}
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[2px] bg-gradient-to-r from-royal-500 via-gold-400 to-gold-500"
          aria-hidden="true"
        />
      )}
    </div>
  );
}
