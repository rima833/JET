import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  MessageCircle,
  Sparkles,
} from 'lucide-react';
import { ServiceIcon } from '@/components/brand/ServiceIcon';
import { ServiceFaqAccordion } from '@/components/services/ServiceFaqAccordion';
import { Badge } from '@/components/ui/Badge';
import { buttonVariants } from '@/components/ui/Button';
import {
  getPublishedServices,
  getServiceBySlug,
  getSiteSettings,
} from '@/lib/data';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const service = await getServiceBySlug(slug);
  if (!service) {
    return { title: 'Service Not Found' };
  }

  return {
    title: service.seo_title || service.title,
    description: service.seo_description || service.short_description,
    openGraph: {
      title: service.seo_title || service.title,
      description: service.seo_description || service.short_description,
    },
  };
}

export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [service, allServices, settings] = await Promise.all([
    getServiceBySlug(slug),
    getPublishedServices(),
    getSiteSettings(),
  ]);

  if (!service) {
    notFound();
  }

  const related = allServices
    .filter((s) => s.id !== service.id && s.category === service.category)
    .slice(0, 3);

  const whatsappUrl = buildWhatsAppUrl({
    phone: settings.company_info.whatsapp_number,
    type: 'service',
    serviceName: service.title,
  });

  const galleryImages = Array.from(
    new Set([
      ...(service.gallery || []),
      ...(service.image_url ? [service.image_url] : []),
    ])
  );

  return (
    <>
      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-navy-950 py-16 text-white lg:py-20">
        <div className="bg-navy-grid pointer-events-none absolute inset-0" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <Link
            href="/services"
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300 transition-colors hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Service Explorer
          </Link>

          <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-gold-400">
                <ServiceIcon name={service.icon} className="h-4 w-4" />
                {service.category}
              </div>
              <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
                {service.title}
              </h1>
              <p className="mt-5 text-base leading-relaxed text-slate-300 sm:text-lg">
                {service.short_description}
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href={`/request-a-quote?service=${encodeURIComponent(service.slug)}`}
                  className={buttonVariants({ variant: 'gold', size: 'lg' })}
                >
                  Request a Quotation
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href={`/contact?subject=${encodeURIComponent(`Enquiry: ${service.title}`)}`}
                  className={buttonVariants({ variant: 'outlineLight', size: 'lg' })}
                >
                  Make an Enquiry
                </Link>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(
                    buttonVariants({ variant: 'outlineLight', size: 'lg' }),
                    'border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/15'
                  )}
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp Enquiry
                </a>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-2xl border border-white/15 bg-navy-900 p-2 shadow-2xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={service.image_url || '/images/hero-engineering.svg'}
                  alt={service.title}
                  className="aspect-[16/10] w-full rounded-xl object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Details Content */}
      <section className="bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="space-y-12 lg:col-span-8">
              {/* Overview */}
              <div>
                <h2 className="font-display text-2xl font-bold text-navy-900">
                  Service Overview
                </h2>
                <div className="mt-4 whitespace-pre-line text-base leading-relaxed text-slate-600">
                  {service.full_description}
                </div>
              </div>

              {/* What the service includes */}
              {service.features.length > 0 && (
                <div>
                  <h2 className="font-display text-2xl font-bold text-navy-900">
                    What This Service Includes
                  </h2>
                  <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
                    {service.features.map((feature) => (
                      <div
                        key={feature}
                        className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                      >
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-royal-600" />
                        <span className="text-sm font-medium text-slate-800">
                          {feature}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Key Benefits */}
              {service.benefits.length > 0 && (
                <div>
                  <h2 className="font-display text-2xl font-bold text-navy-900">
                    Key Benefits
                  </h2>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    {service.benefits.map((benefit) => (
                      <div
                        key={benefit}
                        className="flex items-start gap-3 rounded-xl border border-royal-100 bg-royal-50/40 p-4"
                      >
                        <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-gold-600" />
                        <span className="text-sm text-slate-800">{benefit}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Delivery Process */}
              {service.process_steps.length > 0 && (
                <div>
                  <h2 className="font-display text-2xl font-bold text-navy-900">
                    Our Delivery Process
                  </h2>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    {service.process_steps.map((step, idx) => (
                      <div
                        key={`${step.title}-${idx}`}
                        className="rounded-xl border border-slate-200 bg-white p-5"
                      >
                        <span className="font-mono text-xs font-bold text-royal-600">
                          STEP 0{idx + 1}
                        </span>
                        <h3 className="mt-1.5 font-display text-base font-bold text-navy-900">
                          {step.title}
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                          {step.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Suitable Use Cases */}
              {service.use_cases.length > 0 && (
                <div>
                  <h2 className="font-display text-2xl font-bold text-navy-900">
                    Ideal Use Cases
                  </h2>
                  <ul className="mt-5 space-y-3">
                    {service.use_cases.map((useCase) => (
                      <li
                        key={useCase}
                        className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700"
                      >
                        <Briefcase className="mt-0.5 h-5 w-5 shrink-0 text-navy-700" />
                        <span>{useCase}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Service Gallery */}
              {galleryImages.length > 1 && (
                <div>
                  <h2 className="font-display text-2xl font-bold text-navy-900">
                    Visual Showcase Gallery
                  </h2>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    {galleryImages.map((img, idx) => (
                      <div
                        key={`${img}-${idx}`}
                        className="overflow-hidden rounded-xl border border-slate-200 bg-navy-950"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={img}
                          alt={`${service.title} visual ${idx + 1}`}
                          className="aspect-[16/10] w-full object-cover"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Interactive FAQs */}
              {service.faqs.length > 0 && (
                <div>
                  <h2 className="font-display text-2xl font-bold text-navy-900">
                    Frequently Asked Questions
                  </h2>
                  <div className="mt-5">
                    <ServiceFaqAccordion faqs={service.faqs} />
                  </div>
                </div>
              )}
            </div>

            {/* Sidebar CTA Card */}
            <aside className="lg:col-span-4">
              <div className="sticky top-28 space-y-6">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
                  <Badge variant="royal">Ready to Start?</Badge>
                  <h3 className="mt-4 font-display text-xl font-bold text-navy-900">
                    Get a tailored quotation for {service.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                    Launch the Smart Quotation Wizard with this service
                    pre-selected and receive a unique reference number to track
                    live progress.
                  </p>
                  <div className="mt-6 flex flex-col gap-3">
                    <Link
                      href={`/request-a-quote?service=${encodeURIComponent(service.slug)}`}
                      className={cn(
                        buttonVariants({ variant: 'primary', size: 'md' }),
                        'w-full'
                      )}
                    >
                      Request a Quotation
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      href="/track-quotation"
                      className={cn(
                        buttonVariants({ variant: 'outline', size: 'md' }),
                        'w-full'
                      )}
                    >
                      Track an Existing Quotation
                    </Link>
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-semibold text-emerald-800 transition-colors hover:bg-emerald-100"
                    >
                      <MessageCircle className="h-4 w-4" />
                      Open WhatsApp Chat
                    </a>
                  </div>

                  <div className="mt-6 border-t border-slate-200 pt-4 text-xs text-slate-500">
                    Direct phone: {settings.company_info.phone_primary}
                    <br />
                    Location: {settings.company_info.city}
                  </div>
                </div>

                {related.length > 0 && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-6">
                    <h3 className="font-display text-sm font-bold uppercase tracking-wider text-navy-900">
                      Related in {service.category}
                    </h3>
                    <div className="mt-4 space-y-3">
                      {related.map((item) => (
                        <Link
                          key={item.id}
                          href={`/services/${item.slug}`}
                          className="block rounded-xl border border-slate-100 bg-slate-50 p-3.5 transition-colors hover:border-royal-200 hover:bg-royal-50/40"
                        >
                          <div className="font-display text-sm font-bold text-navy-900">
                            {item.title}
                          </div>
                          <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                            {item.short_description}
                          </p>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </aside>
          </div>
        </div>
      </section>
    </>
  );
}
