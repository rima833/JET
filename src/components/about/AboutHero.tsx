'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Building2,
  Calendar,
  ChevronsRight,
  Code2,
  Cpu,
  MapPin,
  Palette,
  Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { buttonVariants } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

interface AboutHeroProps {
  city: string;
}

const PILLARS = [
  {
    title: 'Technology',
    subtitle: 'Engineering & IT Systems',
    icon: Cpu,
    accent: 'text-royal-400 bg-royal-500/15 ring-royal-400/30',
  },
  {
    title: 'Digital Development',
    subtitle: 'Websites & Applications',
    icon: Code2,
    accent: 'text-sky-300 bg-sky-500/15 ring-sky-400/30',
  },
  {
    title: 'Creative Services',
    subtitle: 'Branding, Graphics & Print',
    icon: Palette,
    accent: 'text-gold-400 bg-gold-500/15 ring-gold-400/30',
  },
];

const AUDIENCES = ['Individuals', 'Businesses', 'Institutions'];

export function AboutHero({ city }: AboutHeroProps) {
  const prefersReducedMotion = useReducedMotion();

  const ease = [0.22, 1, 0.36, 1] as const;

  return (
    <section className="relative overflow-hidden bg-navy-950 py-18 text-white sm:py-24">
      <div className="bg-navy-grid pointer-events-none absolute inset-0 opacity-80" />

      {/* Subtle ambient Royal Blue & Gold glows */}
      <motion.div
        aria-hidden="true"
        animate={
          prefersReducedMotion
            ? undefined
            : { scale: [1, 1.08, 1], opacity: [0.22, 0.32, 0.22] }
        }
        transition={
          prefersReducedMotion
            ? undefined
            : { duration: 7, repeat: Infinity, ease: 'easeInOut' }
        }
        className="pointer-events-none absolute -right-24 -top-24 h-[460px] w-[460px] rounded-full bg-royal-600/25 blur-3xl"
      />
      <motion.div
        aria-hidden="true"
        animate={
          prefersReducedMotion
            ? undefined
            : { scale: [1, 1.1, 1], opacity: [0.14, 0.22, 0.14] }
        }
        transition={
          prefersReducedMotion
            ? undefined
            : { duration: 8, repeat: Infinity, ease: 'easeInOut', delay: 1.5 }
        }
        className="pointer-events-none absolute -bottom-28 -left-24 h-[380px] w-[380px] rounded-full bg-gold-500/15 blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Official JET Statement */}
          <div className="lg:col-span-7">
            <motion.div
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease }}
              className="flex flex-wrap items-center gap-2.5"
            >
              <Badge variant="gold">About JUPLEX</Badge>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/30 bg-gold-500/10 px-3 py-1 text-xs font-semibold text-gold-300 backdrop-blur-sm">
                <Calendar className="h-3.5 w-3.5 text-gold-400" />
                Est. November 2nd, 2017
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-slate-300 backdrop-blur-sm">
                <MapPin className="h-3.5 w-3.5 text-sky-400" />
                {city}
              </span>
            </motion.div>

            <motion.h1
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.08, ease }}
              className="mt-5 font-display text-3xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl"
            >
              <span className="text-white">Juplex Engineering</span>{' '}
              <span className="bg-gradient-to-r from-sky-200 via-royal-200 to-gold-300 bg-clip-text text-transparent">
                Technologies
              </span>{' '}
              <span className="inline-block rounded-xl border border-gold-400/30 bg-gold-500/15 px-2.5 py-0.5 align-middle font-mono text-lg font-bold tracking-wider text-gold-300 sm:text-2xl">
                JET
              </span>
            </motion.h1>

            {/* Styled Official About Narrative Card */}
            <motion.div
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.16, ease }}
              className="mt-6 rounded-2xl border border-white/10 border-l-4 border-l-gold-400 bg-white/[0.04] p-5 shadow-lg shadow-black/20 backdrop-blur-md sm:p-7"
            >
              <p className="text-base leading-relaxed text-slate-200 sm:text-lg">
                <strong className="font-semibold text-white">
                  Juplex Engineering Technologies (JET)
                </strong>{' '}
                is a technology-driven organisation established on{' '}
                <span className="font-semibold text-gold-300">
                  November 2nd, 2017
                </span>
                , dedicated to providing{' '}
                <span className="font-medium text-sky-200">
                  innovative, reliable, and comprehensive technological
                  solutions
                </span>{' '}
                to individuals, businesses, and institutions.
              </p>

              <p className="mt-4 text-base leading-relaxed text-slate-300 sm:text-lg">
                We operate across various areas of{' '}
                <span className="font-semibold text-white">technology</span>,{' '}
                <span className="font-semibold text-sky-200">
                  digital development
                </span>
                , and{' '}
                <span className="font-semibold text-gold-300">
                  creative services
                </span>
                , offering solutions designed to address evolving technological
                needs.
              </p>
            </motion.div>

            {/* Audience Strip + CTAs */}
            <motion.div
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.26, ease }}
              className="mt-7 flex flex-col gap-4 sm:flex-row sm:items-center"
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
                href="/request-a-quote"
                className={buttonVariants({ variant: 'gold', size: 'lg' })}
              >
                Request a Quotation
              </Link>
            </motion.div>
          </div>

          {/* Right Column: Animated JET Identity & Pillars Card */}
          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 0, scale: 0.96, y: 18 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.18, ease }}
            className="lg:col-span-5"
          >
            <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-br from-navy-900/95 via-navy-900/80 to-royal-950/90 p-6 shadow-2xl shadow-black/40 backdrop-blur-md sm:p-7">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-royal-500 via-sky-400 to-gold-400"
              />

              {/* Brand Mark & Founding Stamp */}
              <div className="flex items-center gap-4 border-b border-white/10 pb-5">
                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-gold-400/35 bg-navy-950 shadow-md">
                  <Image
                    src="/brand/juplex-mark.webp"
                    alt="Juplex Engineering Technologies (JET) mark"
                    fill
                    sizes="56px"
                    className="object-cover"
                    priority
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold-400">
                    Established Nov 2, 2017
                  </div>
                  <div className="mt-0.5 font-display text-lg font-extrabold text-white">
                    JUPLEX (JET)
                  </div>
                  <div className="text-xs text-slate-400">
                    Technology-Driven Organisation
                  </div>
                </div>
              </div>

              {/* Animated Core Operating Areas */}
              <div className="mt-5 space-y-3">
                {PILLARS.map((pillar, idx) => {
                  const Icon = pillar.icon;
                  return (
                    <motion.div
                      key={pillar.title}
                      initial={
                        prefersReducedMotion
                          ? { opacity: 1 }
                          : { opacity: 0, x: 14 }
                      }
                      animate={{ opacity: 1, x: 0 }}
                      transition={{
                        duration: 0.45,
                        delay: 0.28 + idx * 0.1,
                        ease,
                      }}
                      whileHover={prefersReducedMotion ? undefined : { x: 4 }}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 transition-colors hover:border-white/20 hover:bg-white/[0.07]"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={cn(
                            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1',
                            pillar.accent
                          )}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="font-display text-sm font-bold text-white">
                            {pillar.title}
                          </div>
                          <div className="text-xs text-slate-400">
                            {pillar.subtitle}
                          </div>
                        </div>
                      </div>
                      <ChevronsRight className="h-4 w-4 shrink-0 text-slate-500" />
                    </motion.div>
                  );
                })}
              </div>

              {/* Who We Serve Pills */}
              <div className="mt-5 border-t border-white/10 pt-4">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <Users className="h-3.5 w-3.5 text-gold-400" />
                  Serving Across Nigeria
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {AUDIENCES.map((aud) => (
                    <span
                      key={aud}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-navy-950/70 px-3 py-1 text-xs font-semibold text-slate-200"
                    >
                      <Building2 className="h-3 w-3 text-royal-400" />
                      {aud}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
