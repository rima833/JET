import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Cpu,
  Layers,
  MessageCircle,
  Palette,
  Printer,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { HeroSection } from '@/components/home/HeroSection';
import { TestimonialsShowcase } from '@/components/home/TestimonialsShowcase';
import { Reveal } from '@/components/motion/Reveal';
import { ServiceIcon } from '@/components/brand/ServiceIcon';
import { Badge } from '@/components/ui/Badge';
import { buttonVariants } from '@/components/ui/Button';
import {
  getActiveHeroSlides,
  getHeroSlideshowSettings,
  getPublishedProjects,
  getPublishedServices,
  getPublishedTestimonials,
  getSiteSettings,
} from '@/lib/data';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const PILLARS = [
  {
    title: 'Technology & IT Services',
    summary:
      'Hardware diagnostics, laptop and desktop repairs, preventive maintenance, and responsive IT support.',
    icon: Wrench,
    href: '/services#technology-it-services',
  },
  {
    title: 'Graphics & Multimedia',
    summary:
      'Disciplined visual identities, logo systems, marketing design, and engaging multimedia presentations.',
    icon: Palette,
    href: '/services#graphics-multimedia',
  },
  {
    title: 'Printing & Customisation',
    summary:
      'Commercial DTF transfers, custom T-shirts, team jerseys, souvenirs, flyers, banners, and signboards.',
    icon: Printer,
    href: '/services#printing-customisation',
  },
  {
    title: 'Digital Development',
    summary:
      'Fast corporate websites, database-driven web applications, internal dashboards, and custom software.',
    icon: Cpu,
    href: '/services#digital-development',
  },
];

const WHY_CHOOSE = [
  {
    title: 'Multidisciplinary Under One Roof',
    description:
      'Coordinate IT hardware support, brand identity, commercial printing, and web software with a single accountable team in Abuja.',
    icon: Layers,
  },
  {
    title: 'Engineering Rigour & Quality Control',
    description:
      'Every workstation repair, print run, and software deployment undergoes structured inspection before client handover.',
    icon: ShieldCheck,
  },
  {
    title: 'Clear Specifications & Honest Quoting',
    description:
      'Every quotation request is logged with a tracked reference number, scoped transparently, and reviewed before approval.',
    icon: ClipboardCheck,
  },
  {
    title: 'Modern Craft, Built for Reliability',
    description:
      'From wash-durable DTF transfers to responsive cloud-backed web applications, we focus on work that performs long after delivery.',
    icon: Sparkles,
  },
];

const PROCESS_STEPS = [
  {
    step: '01',
    title: 'Discovery & Brief',
    description:
      'Share your requirements online, by phone, or on WhatsApp. We clarify technical scope, materials, and timelines.',
  },
  {
    step: '02',
    title: 'Specification & Quote',
    description:
      'We assess your brief and prepare a clear, itemised quotation in NGN with realistic delivery milestones.',
  },
  {
    step: '03',
    title: 'Precision Execution',
    description:
      'Our specialists engineer, design, print, or build your deliverables with checkpoint updates along the way.',
  },
  {
    step: '04',
    title: 'Verification & Handover',
    description:
      'Final quality verification, clean delivery or deployment, and ongoing technical support whenever you need it.',
  },
];

export default async function HomePage() {
  const [
    settings,
    services,
    projects,
    testimonials,
    heroSlides,
    slideshowSettings,
  ] = await Promise.all([
    getSiteSettings(),
    getPublishedServices(),
    getPublishedProjects(),
    getPublishedTestimonials(),
    getActiveHeroSlides(),
    getHeroSlideshowSettings(),
  ]);

  const featuredServices = services.filter((s) => s.is_featured).slice(0, 6);
  const displayServices =
    featuredServices.length > 0 ? featuredServices : services.slice(0, 6);
  const featuredProjects = projects.filter((p) => p.is_featured).slice(0, 4);
  const displayProjects =
    featuredProjects.length > 0 ? featuredProjects : projects.slice(0, 4);

  const whatsappUrl = buildWhatsAppUrl({
    phone: settings.company_info.whatsapp_number,
    type: 'quote',
  });

  return (
    <>
      <HeroSection
        settings={settings}
        heroSlides={heroSlides}
        slideshowSettings={slideshowSettings}
      />

      {/* Company Introduction & 4 Divisions */}
      <section className="border-b border-slate-100 bg-white py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-end">
            <Reveal className="lg:col-span-7">
              <Badge variant="royal">Who We Are</Badge>
              <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">
                A unified technology, creative, and engineering partner in Abuja.
              </h2>
            </Reveal>
            <Reveal delay={0.08} className="lg:col-span-5">
              <p className="text-base leading-relaxed text-slate-600">
                Businesses and individuals rarely need just one isolated service.
                JUPLEX bridges technical infrastructure, visual communication,
                commercial print customisation, and digital software so every
                part of your project moves in sync.
              </p>
              <Link
                href="/about"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-royal-600 hover:text-royal-700"
              >
                Learn more about JUPLEX
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Reveal>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {PILLARS.map((pillar, idx) => {
              const Icon = pillar.icon;
              return (
                <Reveal key={pillar.title} delay={idx * 0.06}>
                  <Link
                    href={pillar.href}
                    className="group flex h-full flex-col justify-between rounded-2xl border border-slate-200/90 bg-slate-50/50 p-6 transition-all duration-200 hover:-translate-y-1 hover:border-royal-300 hover:bg-white hover:shadow-lg hover:shadow-navy-900/5"
                  >
                    <div>
                      <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 text-gold-400 transition-colors group-hover:bg-royal-600 group-hover:text-white">
                        <Icon className="h-5 w-5" />
                      </div>
                      <h3 className="mt-5 font-display text-lg font-bold text-navy-900">
                        {pillar.title}
                      </h3>
                      <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                        {pillar.summary}
                      </p>
                    </div>
                    <span className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-royal-600">
                      Explore division
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                    </span>
                  </Link>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Live Services Overview from Supabase */}
      <section className="bg-blueprint-grid bg-slate-50 py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <Reveal>
              <Badge variant="gold">Our Services</Badge>
              <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">
                Solutions engineered for real business outcomes
              </h2>
              <p className="mt-3 max-w-2xl text-base text-slate-600">
                Browse our core capabilities across IT systems, brand design,
                high-precision printing, and custom digital engineering.
              </p>
            </Reveal>
            <Reveal delay={0.1}>
              <Link
                href="/services"
                className={buttonVariants({ variant: 'outline', size: 'md' })}
              >
                View All Services
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Reveal>
          </div>

          {displayServices.length === 0 ? (
            <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-600">
              Published services will appear here once configured in the JUPLEX
              Admin Dashboard.
            </div>
          ) : (
            <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {displayServices.map((service, idx) => (
                <Reveal key={service.id} delay={idx * 0.05}>
                  <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-royal-200 hover:shadow-xl hover:shadow-navy-900/8">
                    <div className="relative aspect-[16/9] overflow-hidden bg-navy-900">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={service.image_url || '/images/hero-engineering.svg'}
                        alt={service.title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute top-3 left-3">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-navy-950/85 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                          <ServiceIcon
                            name={service.icon}
                            className="h-3.5 w-3.5 text-gold-400"
                          />
                          {service.category}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-6">
                      <div>
                        <h3 className="font-display text-lg font-bold text-navy-900 group-hover:text-royal-600 transition-colors">
                          <Link href={`/services/${service.slug}`}>
                            {service.title}
                          </Link>
                        </h3>
                        <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                          {service.short_description}
                        </p>
                      </div>

                      <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
                        <Link
                          href={`/services/${service.slug}`}
                          className="inline-flex items-center gap-1.5 text-sm font-semibold text-royal-600 hover:text-royal-700"
                        >
                          Service Details
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                        <Link
                          href={`/request-quote?service=${encodeURIComponent(service.slug)}`}
                          className="text-xs font-semibold text-slate-500 hover:text-navy-900"
                        >
                          Get Quote
                        </Link>
                      </div>
                    </div>
                  </article>
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Why Choose JUPLEX */}
      <section className="bg-navy-950 py-20 text-white lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            <Reveal className="lg:col-span-5">
              <span className="inline-flex items-center gap-2 rounded-full border border-gold-500/30 bg-gold-500/10 px-3 py-1 text-xs font-semibold text-gold-400">
                Why Choose JUPLEX
              </span>
              <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Built on technical discipline, creative precision, and dependability.
              </h2>
              <p className="mt-4 text-base leading-relaxed text-slate-300">
                We combine practical engineering skill with clean commercial
                execution—ensuring individuals, SMEs, and institutions across
                Abuja receive work they are proud to deploy and display.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/request-quote"
                  className={buttonVariants({ variant: 'gold', size: 'md' })}
                >
                  Start a Project Brief
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/contact"
                  className={buttonVariants({ variant: 'outlineLight', size: 'md' })}
                >
                  Speak With Our Team
                </Link>
              </div>
            </Reveal>

            <div className="grid gap-5 sm:grid-cols-2 lg:col-span-7">
              {WHY_CHOOSE.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <Reveal key={item.title} delay={idx * 0.07}>
                    <div className="h-full rounded-2xl border border-white/10 bg-navy-900/70 p-6 transition-colors hover:border-royal-500/50">
                      <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-royal-600/20 text-gold-400">
                        <Icon className="h-5 w-5" />
                      </div>
                      <h3 className="mt-4 font-display text-lg font-semibold text-white">
                        {item.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-slate-300">
                        {item.description}
                      </p>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Featured Portfolio Projects */}
      <section className="border-b border-slate-100 bg-white py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <Reveal>
              <Badge variant="royal">Portfolio &amp; Capabilities</Badge>
              <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">
                Featured Work &amp; Capability Showcases
              </h2>
              <p className="mt-3 max-w-2xl text-base text-slate-600">
                Explore published projects across IT systems, brand design,
                custom printing, and web engineering. Illustrative capability
                showcases are clearly badged separately from completed client
                projects.
              </p>
            </Reveal>
            <Reveal delay={0.1}>
              <Link
                href="/portfolio"
                className={buttonVariants({ variant: 'outline', size: 'md' })}
              >
                Explore Full Portfolio
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Reveal>
          </div>

          {displayProjects.length === 0 ? (
            <div className="mt-10 rounded-2xl border border-slate-200 bg-slate-50 p-10 text-center text-slate-600">
              No published portfolio entries yet. Administrators can publish
              projects directly from the Admin Dashboard.
            </div>
          ) : (
            <div className="mt-12 grid gap-6 md:grid-cols-2">
              {displayProjects.map((project, idx) => (
                <Reveal key={project.id} delay={idx * 0.06}>
                  <Link
                    href={`/portfolio/${project.slug}`}
                    className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition-all duration-200 hover:-translate-y-1 hover:border-royal-300 hover:shadow-xl hover:shadow-navy-900/8"
                  >
                    <div className="relative aspect-[16/9] overflow-hidden bg-navy-900">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={project.cover_image || '/images/hero-engineering.svg'}
                        alt={project.title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute top-3 left-3 flex flex-wrap gap-2">
                        <Badge variant="navy">{project.category}</Badge>
                        {project.is_sample && (
                          <Badge variant="gold">Sample Showcase</Badge>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-1 flex-col justify-between p-6">
                      <div>
                        <h3 className="font-display text-xl font-bold text-navy-900 group-hover:text-royal-600 transition-colors">
                          {project.title}
                        </h3>
                        <p className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-slate-600">
                          {project.description}
                        </p>
                      </div>
                      <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-royal-600">
                        View Case Details
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                      </span>
                    </div>
                  </Link>
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Our Working Process */}
      <section className="bg-slate-50 py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Reveal className="max-w-2xl">
            <Badge variant="royal">How We Work</Badge>
            <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">
              A clear, structured process from brief to delivery
            </h2>
          </Reveal>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {PROCESS_STEPS.map((item, idx) => (
              <Reveal key={item.step} delay={idx * 0.07}>
                <div className="relative h-full rounded-2xl border border-slate-200/90 bg-white p-6">
                  <span className="font-mono text-sm font-bold text-royal-600">
                    {item.step}
                  </span>
                  <h3 className="mt-3 font-display text-lg font-bold text-navy-900">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Verified Customer Testimonials (Never Fabricated) */}
      <section className="border-t border-slate-100 bg-white py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Reveal className="max-w-2xl">
            <Badge variant="gold">Client Feedback</Badge>
            <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">
              Verified Customer Testimonials
            </h2>
          </Reveal>

          {testimonials.length > 0 ? (
            <TestimonialsShowcase testimonials={testimonials} />
          ) : (
            <Reveal delay={0.08}>
              <div className="mt-10 flex flex-col items-start justify-between gap-6 rounded-2xl border border-slate-200 bg-slate-50 p-8 sm:flex-row sm:items-center">
                <div className="max-w-xl">
                  <div className="inline-flex items-center gap-2 text-sm font-semibold text-navy-900">
                    <Compass className="h-4 w-4 text-royal-600" />
                    Committed to Verified Reviews Only
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    JUPLEX publishes only genuine, verified feedback from real
                    clients. As client testimonials are verified and published
                    in our Admin Dashboard, they appear here automatically.
                  </p>
                </div>
                <Link
                  href="/contact"
                  className={buttonVariants({ variant: 'outline', size: 'md' })}
                >
                  Share Your Experience
                </Link>
              </div>
            </Reveal>
          )}
        </div>
      </section>

      {/* Contact / Quotation CTA Banner */}
      <section className="py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Reveal>
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy-950 via-navy-900 to-royal-800 px-6 py-14 text-white shadow-2xl sm:px-12 lg:py-16">
              <div className="bg-navy-grid pointer-events-none absolute inset-0" />
              <div className="relative grid gap-8 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-7">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-gold-400">
                    <CheckCircle2 className="h-4 w-4" />
                    Ready When You Are
                  </span>
                  <h2 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">
                    Have a project, IT issue, or print run in Abuja?
                  </h2>
                  <p className="mt-4 max-w-xl text-base text-slate-300">
                    Submit your specifications for a structured quotation with a
                    tracked reference number, or connect directly with our team.
                  </p>
                </div>
                <div className="flex flex-col gap-3 sm:flex-row lg:col-span-5 lg:justify-end">
                  <Link
                    href="/request-quote"
                    className={buttonVariants({ variant: 'gold', size: 'lg' })}
                  >
                    Request a Quote
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      buttonVariants({ variant: 'outlineLight', size: 'lg' })
                    )}
                  >
                    <MessageCircle className="h-4 w-4 text-emerald-400" />
                    WhatsApp Us
                  </a>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
