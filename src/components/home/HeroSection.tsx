'use client';

import Link from 'next/link';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronsRight,
  MapPin,
  MessageCircle,
  Phone,
} from 'lucide-react';
import { buttonVariants } from '@/components/ui/Button';
import { HeroSlideshow } from '@/components/home/HeroSlideshow';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import { cn } from '@/lib/utils';
import type {
  HeroSlide,
  HeroSlideshowSettings,
  SiteSettings,
} from '@/types/database';

interface HeroSectionProps {
  settings: SiteSettings;
  heroSlides: HeroSlide[];
  slideshowSettings: HeroSlideshowSettings;
}

export function HeroSection({
  settings,
  heroSlides,
  slideshowSettings,
}: HeroSectionProps) {
  const prefersReducedMotion = useReducedMotion();
  const { company_info } = settings;
  const whatsappUrl = buildWhatsAppUrl({
    phone: company_info.whatsapp_number,
    type: 'general',
  });

  const headlineLines = [
    {
      text: 'Engineering Technology.',
      arrowClass: 'text-royal-400 drop-shadow-[0_0_12px_rgba(96,165,250,0.75)]',
      textClass:
        'bg-gradient-to-r from-white via-white to-slate-200 bg-clip-text text-transparent',
      delay: 0.08,
      arrowX: [0, 12, 0, 0],
      arrowScale: [1, 1.2, 1, 1],
      arrowOpacity: [0.55, 1, 0.55, 0.55],
      textX: [0, 5, 0, 0],
      times: [0, 0.14, 0.31, 1],
    },
    {
      text: 'Powering Creativity.',
      arrowClass: 'text-sky-400 drop-shadow-[0_0_12px_rgba(56,189,248,0.8)]',
      textClass:
        'bg-gradient-to-r from-sky-200 via-royal-200 to-indigo-200 bg-clip-text text-transparent',
      delay: 0.22,
      arrowX: [0, 0, 12, 0, 0],
      arrowScale: [1, 1, 1.2, 1, 1],
      arrowOpacity: [0.55, 0.55, 1, 0.55, 0.55],
      textX: [0, 0, 5, 0, 0],
      times: [0, 0.33, 0.47, 0.64, 1],
    },
    {
      text: 'Building Digital Experiences.',
      arrowClass: 'text-gold-400 drop-shadow-[0_0_14px_rgba(251,191,36,0.85)]',
      textClass:
        'bg-gradient-to-r from-gold-300 via-gold-400 to-amber-300 bg-clip-text text-transparent',
      delay: 0.36,
      arrowX: [0, 0, 12, 0, 0],
      arrowScale: [1, 1, 1.2, 1, 1],
      arrowOpacity: [0.55, 0.55, 1, 0.55, 0.55],
      textX: [0, 0, 5, 0, 0],
      times: [0, 0.66, 0.8, 0.97, 1],
    },
  ];

  return (
    <section className="relative overflow-hidden bg-navy-950 text-white">
      <div className="bg-navy-grid pointer-events-none absolute inset-0" />
      <div
        className="pointer-events-none absolute -top-24 right-0 h-[520px] w-[520px] rounded-full bg-royal-600/20 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute bottom-0 left-0 h-[360px] w-[360px] rounded-full bg-gold-500/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Copy Column */}
          <div className="lg:col-span-6">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-slate-200 backdrop-blur-sm"
            >
              <MapPin className="h-3.5 w-3.5 text-gold-400" />
              <span>Abuja, Nigeria &middot; Engineering, Print &amp; Digital Solutions</span>
            </motion.div>

            <h1 className="mt-6 flex flex-col gap-2.5 font-display text-[1.7rem] font-extrabold leading-[1.12] tracking-tight sm:gap-3 sm:text-4xl lg:text-[2.1rem] xl:text-[2.45rem]">
              {headlineLines.map((line) => (
                <motion.span
                  key={line.text}
                  initial={
                    prefersReducedMotion ? { opacity: 1 } : { opacity: 0, x: -18 }
                  }
                  animate={{ opacity: 1, x: 0 }}
                  transition={{
                    duration: 0.55,
                    delay: line.delay,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="group flex items-center gap-2 sm:gap-2.5"
                >
                  <motion.span
                    aria-hidden="true"
                    animate={
                      prefersReducedMotion
                        ? undefined
                        : {
                            x: line.arrowX,
                            scale: line.arrowScale,
                            opacity: line.arrowOpacity,
                          }
                    }
                    transition={
                      prefersReducedMotion
                        ? undefined
                        : {
                            duration: 3.3,
                            times: line.times,
                            repeat: Infinity,
                            ease: 'easeInOut',
                          }
                    }
                    className={cn(
                      'inline-flex shrink-0 items-center justify-center will-change-transform',
                      line.arrowClass
                    )}
                  >
                    <ChevronsRight
                      className="h-6 w-6 sm:h-8 sm:w-8 lg:h-7 lg:w-7 xl:h-8 xl:w-8"
                      strokeWidth={2.75}
                    />
                  </motion.span>
                  <motion.span
                    animate={
                      prefersReducedMotion ? undefined : { x: line.textX }
                    }
                    transition={
                      prefersReducedMotion
                        ? undefined
                        : {
                            duration: 3.3,
                            times: line.times,
                            repeat: Infinity,
                            ease: 'easeInOut',
                          }
                    }
                    className={cn(
                      'inline-block pb-0.5 will-change-transform lg:whitespace-nowrap',
                      line.textClass
                    )}
                  >
                    {line.text}
                  </motion.span>
                </motion.span>
              ))}
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.16 }}
              className="mt-6 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg"
            >
              JUPLEX Engineering Technologies delivers innovative technology,
              engineering support, creative printing and digital solutions that
              help individuals and businesses bring their ideas to life.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.24 }}
              className="mt-8 flex flex-col gap-3.5 sm:flex-row sm:items-center"
            >
              <Link
                href="/services"
                className={cn(
                  buttonVariants({ variant: 'primary', size: 'lg' }),
                  'shadow-lg shadow-royal-600/25'
                )}
              >
                Explore Our Services
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/request-quote"
                className={buttonVariants({ variant: 'gold', size: 'lg' })}
              >
                Request a Quote
              </Link>
            </motion.div>

            {/* Disciplines Quick Strip */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.34 }}
              className="mt-10 grid grid-cols-2 gap-3 border-t border-white/10 pt-6 text-xs text-slate-300 sm:grid-cols-4"
            >
              {[
                'IT & Computer Repair',
                'Branding & Multimedia',
                'DTF & Commercial Print',
                'Web & Software Dev',
              ].map((item) => (
                <div key={item} className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-gold-400" />
                  <span>{item}</span>
                </div>
              ))}
            </motion.div>
          </div>

          {/* Visual Composition Column */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6"
          >
            <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-navy-900/80 p-2 shadow-2xl shadow-black/40">
              <HeroSlideshow
                initialSlides={heroSlides}
                initialSettings={slideshowSettings}
              />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-navy-950/90 px-4 py-3 text-xs text-slate-300">
                <div className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-gold-400" />
                  <a
                    href={`tel:${company_info.phone_primary.replace(/\s+/g, '')}`}
                    className="font-medium text-white hover:text-gold-400"
                  >
                    {company_info.phone_primary}
                  </a>
                </div>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-medium text-emerald-400 hover:text-emerald-300"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp Direct
                </a>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
