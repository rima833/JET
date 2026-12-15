import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Eye,
  HeartHandshake,
  Layers,
  MapPin,
  ShieldCheck,
  Sparkles,
  Target,
} from 'lucide-react';
import { AboutHero } from '@/components/about/AboutHero';
import { Reveal } from '@/components/motion/Reveal';
import { Badge } from '@/components/ui/Badge';
import { buttonVariants } from '@/components/ui/Button';
import { getSiteSettings } from '@/lib/data';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'About Us',
  description:
    'Juplex Engineering Technologies (JET), established November 2nd, 2017, delivers innovative, reliable, and comprehensive technology, digital development, and creative solutions.',
};

const VALUES = [
  {
    title: 'Engineering Precision',
    description:
      'We diagnose thoroughly, specify cleanly, and execute work with disciplined attention to technical detail.',
    icon: ShieldCheck,
  },
  {
    title: 'Creative Clarity',
    description:
      'Whether designing a brand system, printing custom apparel, or building an interface, visual polish and readability come first.',
    icon: Layers,
  },
  {
    title: 'Honest Communication',
    description:
      'Clear scopes, realistic timelines, transparent quotations, and proactive updates with zero guesswork.',
    icon: HeartHandshake,
  },
  {
    title: 'Dependable Delivery',
    description:
      'We stand behind every repaired workstation, commercial print run, and software platform we hand over.',
    icon: Compass,
  },
];

const QUALITY_STANDARDS = [
  'Structured pre-work assessment and scope confirmation before execution begins.',
  'Material, component, and code verification matched to the actual use case.',
  'Multi-point functional and visual inspection prior to client handover.',
  'Accessible post-delivery technical support from our team in Abuja.',
];

export default async function AboutPage() {
  const settings = await getSiteSettings();

  return (
    <>
      {/* Animated Page Header */}
      <AboutHero city={settings.company_info.city} />

      {/* Who We Are */}
      <section className="bg-white py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            <Reveal className="lg:col-span-6">
              <Badge variant="royal">Who We Are</Badge>
              <h2 className="mt-4 font-display text-3xl font-extrabold leading-tight tracking-tight text-navy-900 sm:text-4xl">
                Technology enthusiasts, creative thinkers &amp;{' '}
                <span className="bg-gradient-to-r from-royal-600 via-royal-500 to-sky-600 bg-clip-text text-transparent">
                  solution-driven professionals.
                </span>
              </h2>

              <div className="mt-5 space-y-4 text-base leading-relaxed text-slate-600">
                <p>
                  At{' '}
                  <strong className="font-semibold text-navy-900">
                    Juplex Engineering Technologies
                  </strong>
                  , we see technology as more than a collection of tools and
                  systems — we see it as a powerful instrument for{' '}
                  <span className="font-medium text-royal-700">
                    solving problems, creating opportunities, connecting people,
                  </span>{' '}
                  and transforming possibilities into reality.
                </p>
                <p>
                  We embrace a culture of creativity, continuous learning,
                  professionalism, and customer satisfaction, combining
                  technical expertise with innovative thinking to build
                  solutions that are practical, efficient, accessible, and
                  impactful.
                </p>
                <p>
                  Forward-thinking and adaptable, we evolve alongside a changing
                  technological landscape — serving individuals, businesses, and
                  institutions with dedication, integrity, and a determination
                  to deliver excellence.
                </p>
              </div>

              <div className="mt-6 flex flex-wrap gap-2">
                {[
                  'Creativity',
                  'Continuous Learning',
                  'Integrity',
                  'Customer Satisfaction',
                ].map((trait) => (
                  <span
                    key={trait}
                    className="inline-flex items-center gap-1.5 rounded-full border border-royal-100 bg-royal-50/70 px-3 py-1 text-xs font-semibold text-royal-800"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-gold-500" />
                    {trait}
                  </span>
                ))}
              </div>

              <div className="mt-6 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-navy-900">
                <MapPin className="h-4 w-4 text-royal-600" />
                Operating in {settings.company_info.address}
              </div>
            </Reveal>

            <Reveal delay={0.1} className="space-y-5 lg:col-span-6">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-navy-900 p-2 shadow-xl shadow-navy-900/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={
                    settings.company_info.about_image_url?.trim() ||
                    '/images/hero-engineering.svg'
                  }
                  alt="JUPLEX Engineering Technologies — Who We Are"
                  className="aspect-[10/7] w-full rounded-xl object-cover"
                />
              </div>

              {/* Signature "We are JET." Statement Card */}
              <div className="relative overflow-hidden rounded-2xl border border-royal-400/30 bg-gradient-to-br from-navy-950 via-navy-900 to-royal-900 p-6 text-white shadow-lg shadow-navy-950/20">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-royal-400 via-sky-400 to-gold-400"
                />
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-gold-400">
                  <Sparkles className="h-3.5 w-3.5" />
                  We Are JET
                </div>
                <p className="mt-2.5 font-display text-lg font-bold leading-snug text-white sm:text-xl">
                  Driven by{' '}
                  <span className="text-sky-300">innovation</span>, defined by{' '}
                  <span className="text-gold-300">excellence</span>, and
                  committed to taking technology{' '}
                  <span className="bg-gradient-to-r from-gold-300 via-gold-400 to-amber-300 bg-clip-text text-transparent">
                    beyond boundaries.
                  </span>
                </p>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Mission & Vision */}
      <section className="bg-slate-50 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-8 md:grid-cols-2">
            <Reveal>
              <div className="relative h-full overflow-hidden rounded-2xl border border-slate-200 bg-white p-8 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-royal-300 hover:shadow-md">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-royal-600 via-sky-500 to-royal-400"
                />
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-royal-50 text-royal-600 ring-1 ring-royal-100">
                  <Target className="h-6 w-6" />
                </div>
                <h2 className="mt-5 font-display text-2xl font-bold text-navy-900">
                  Our Mission
                </h2>
                <p className="mt-3 text-base leading-relaxed text-slate-600">
                  To bridge technological gaps through{' '}
                  <span className="font-medium text-royal-700">
                    creativity, innovation, technical excellence, and
                    customer-focused services
                  </span>{' '}
                  that empower people and organisations to thrive in an
                  increasingly digital world.
                </p>
              </div>
            </Reveal>

            <Reveal delay={0.08}>
              <div className="relative h-full overflow-hidden rounded-2xl border border-navy-800 bg-gradient-to-br from-navy-950 via-navy-900 to-royal-950 p-8 text-white shadow-lg shadow-navy-950/15 transition-all duration-300 hover:-translate-y-1">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-gold-400 via-amber-300 to-sky-400"
                />
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gold-500/15 text-gold-400 ring-1 ring-gold-400/25">
                  <Eye className="h-6 w-6" />
                </div>
                <h2 className="mt-5 font-display text-2xl font-bold text-white">
                  Our Vision
                </h2>
                <p className="mt-3 text-base leading-relaxed text-slate-300">
                  To shape the future of technology by becoming a{' '}
                  <span className="font-medium text-gold-300">
                    leading force in delivering innovative digital and
                    technological solutions
                  </span>{' '}
                  across national and international boundaries.
                </p>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Core Values */}
      <section className="bg-white py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Reveal className="max-w-2xl">
            <Badge variant="royal">Our Values</Badge>
            <h2 className="mt-4 font-display text-3xl font-bold text-navy-900">
              Principles that guide every project
            </h2>
          </Reveal>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {VALUES.map((val, idx) => {
              const Icon = val.icon;
              return (
                <Reveal key={val.title} delay={idx * 0.06}>
                  <div className="h-full rounded-2xl border border-slate-200 bg-slate-50/50 p-6">
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-navy-900 text-gold-400">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 font-display text-lg font-bold text-navy-900">
                      {val.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      {val.description}
                    </p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Approach to Quality & Customer Commitment */}
      <section className="border-t border-slate-100 bg-slate-50 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-12">
            <Reveal className="lg:col-span-6">
              <Badge variant="gold">Quality &amp; Commitment</Badge>
              <h2 className="mt-4 font-display text-3xl font-bold text-navy-900">
                Our Approach to Quality
              </h2>
              <p className="mt-4 text-base leading-relaxed text-slate-600">
                Quality is not an afterthought added at delivery. It is built
                into how we diagnose systems, calibrate artwork for print, test
                software interfaces, and communicate milestones with every
                customer.
              </p>
              <ul className="mt-6 space-y-3.5">
                {QUALITY_STANDARDS.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-3 text-sm text-slate-700"
                  >
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-royal-600" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </Reveal>

            <Reveal delay={0.1} className="lg:col-span-6">
              <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-white p-8">
                <div>
                  <h3 className="font-display text-2xl font-bold text-navy-900">
                    Our Commitment to Customers
                  </h3>
                  <p className="mt-4 text-base leading-relaxed text-slate-600">
                    Whether you are commissioning a single custom jersey set,
                    resolving an urgent office workstation fault, or building a
                    company-wide web platform, you receive direct communication,
                    respect for your timeline, and honest technical advice.
                  </p>
                  <p className="mt-4 text-base leading-relaxed text-slate-600">
                    We do not make inflated promises—we scope accurately, track
                    every enquiry and quote request transparently, and deliver
                    work engineered to last.
                  </p>
                </div>

                <div className="mt-8 flex flex-wrap gap-3 border-t border-slate-100 pt-6">
                  <Link
                    href="/contact"
                    className={buttonVariants({ variant: 'primary', size: 'md' })}
                  >
                    Contact JUPLEX
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/request-quote"
                    className={buttonVariants({ variant: 'outline', size: 'md' })}
                  >
                    Request a Quotation
                  </Link>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>
    </>
  );
}
