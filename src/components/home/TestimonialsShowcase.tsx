'use client';

import { useEffect, useState, useCallback } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Quote,
  Star,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Testimonial } from '@/types/database';

interface TestimonialsShowcaseProps {
  testimonials: Testimonial[];
}

const AUTO_ADVANCE_MS = 5000;

function TestimonialCard({ item }: { item: Testimonial }) {
  const safeRating = Math.min(5, Math.max(1, Math.round(item.rating || 5)));

  return (
    <blockquote className="group/card relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-gradient-to-b from-white to-slate-50/70 p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-royal-300 hover:shadow-xl hover:shadow-navy-900/8">
      {/* Top Royal-to-Gold accent bar on hover */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-royal-600 via-sky-400 to-gold-400 opacity-0 transition-opacity duration-300 group-hover/card:opacity-100"
      />

      {/* Decorative ambient quote mark */}
      <Quote
        aria-hidden="true"
        className="pointer-events-none absolute right-5 top-5 h-9 w-9 text-royal-100/80 transition-colors duration-300 group-hover/card:text-gold-200"
      />

      <div className="relative">
        <div
          className="flex items-center gap-1"
          aria-label={`Rated ${safeRating} out of 5 stars`}
        >
          {Array.from({ length: 5 }).map((_, i) => (
            <Star
              key={i}
              className={cn(
                'h-4 w-4',
                i < safeRating
                  ? 'fill-gold-500 text-gold-500'
                  : 'fill-slate-200 text-slate-200'
              )}
            />
          ))}
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-700 sm:text-[15px]">
          &ldquo;{item.testimonial}&rdquo;
        </p>

        {item.service_name && (
          <div className="mt-3">
            <span className="inline-flex items-center rounded-md border border-slate-200/80 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
              {item.service_name}
            </span>
          </div>
        )}
      </div>

      <footer className="relative mt-6 flex items-center justify-between gap-3 border-t border-slate-200/80 pt-4">
        <div className="flex min-w-0 items-center gap-3">
          {item.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.image_url}
              alt={item.customer_name}
              className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-royal-100"
            />
          ) : (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-navy-900 to-royal-700 text-sm font-bold text-white ring-2 ring-royal-100">
              {item.customer_name.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-navy-900">
              {item.customer_name}
            </div>
            {item.company_name && (
              <div className="truncate text-xs text-slate-500">
                {item.company_name}
              </div>
            )}
          </div>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-royal-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-royal-700">
          <CheckCircle2 className="h-3 w-3 text-royal-600" />
          Verified
        </span>
      </footer>
    </blockquote>
  );
}

export function TestimonialsShowcase({
  testimonials,
}: TestimonialsShowcaseProps) {
  const total = testimonials.length;
  const shouldSlide = total > 3;

  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [isHovered, setIsHovered] = useState(false);

  const handleNext = useCallback(() => {
    setDirection(1);
    setActiveIndex((prev) => (prev + 1) % total);
  }, [total]);

  const handlePrev = useCallback(() => {
    setDirection(-1);
    setActiveIndex((prev) => (prev - 1 + total) % total);
  }, [total]);

  // Move automatically every 5 seconds infinitely when more than 3 testimonials exist
  useEffect(() => {
    if (!shouldSlide || isHovered) return;
    const timer = window.setInterval(() => {
      setDirection(1);
      setActiveIndex((prev) => (prev + 1) % total);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [shouldSlide, isHovered, total]);

  // Static clean grid when 3 or fewer testimonials
  if (!shouldSlide) {
    return (
      <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {testimonials.map((item) => (
          <div key={item.id}>
            <TestimonialCard item={item} />
          </div>
        ))}
      </div>
    );
  }

  // Visible 3-card sliding window wrapping infinitely around all testimonials
  const visibleItems = [0, 1, 2].map((offset) => {
    const idx = (activeIndex + offset) % total;
    return testimonials[idx];
  });

  return (
    <div
      className="mt-12"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      aria-roledescription="carousel"
      aria-label="Verified customer testimonials"
    >
      {/* Cinematic Animated 3-Card Stage */}
      <div className="relative overflow-hidden py-2">
        <AnimatePresence mode="popLayout" initial={false} custom={direction}>
          <motion.div
            key={activeIndex}
            custom={direction}
            initial={{ opacity: 0, x: direction > 0 ? 72 : -72 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: direction > 0 ? -72 : 72 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="grid w-full grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
          >
            {visibleItems.map((item, slotIdx) => (
              <div
                key={`${activeIndex}-${item.id}`}
                className={cn(
                  slotIdx === 1 && 'hidden md:block',
                  slotIdx === 2 && 'hidden lg:block'
                )}
              >
                <TestimonialCard item={item} />
              </div>
            ))}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Clean Minimalist Bottom Indicators & Subtle Arrows */}
      <div className="mt-8 flex items-center justify-center gap-4">
        <button
          type="button"
          onClick={handlePrev}
          aria-label="Previous testimonial"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-navy-900 shadow-2xs transition-all hover:border-royal-400 hover:bg-royal-50 hover:text-royal-700 cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2">
          {testimonials.map((t, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={t.id}
                type="button"
                aria-label={`View testimonial ${idx + 1}`}
                onClick={() => {
                  setDirection(idx >= activeIndex ? 1 : -1);
                  setActiveIndex(idx);
                }}
                className={cn(
                  'h-2 rounded-full transition-all duration-300 cursor-pointer',
                  isActive
                    ? 'w-7 bg-gradient-to-r from-royal-600 to-gold-500'
                    : 'w-2 bg-slate-300 hover:bg-royal-300'
                )}
              />
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleNext}
          aria-label="Next testimonial"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-navy-900 shadow-2xs transition-all hover:border-royal-400 hover:bg-royal-50 hover:text-royal-700 cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
