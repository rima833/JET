import type { Metadata } from 'next';
import { Layers, ShieldCheck, Sparkles } from 'lucide-react';
import { SmartQuoteWizard } from '@/components/forms/SmartQuoteWizard';
import { Badge } from '@/components/ui/Badge';
import {
  getActiveQuotationTemplates,
  getPublishedServices,
  getSiteSettings,
} from '@/lib/data';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Request a Quote',
  description:
    'Configure single or multi-service project requirements with JUPLEX Engineering Technologies dynamic quotation wizard and receive a unique tracking reference.',
};

export default async function RequestAQuotePage({
  searchParams,
}: {
  searchParams: Promise<{ service?: string; template?: string }>;
}) {
  const [templates, services, settings, query] = await Promise.all([
    getActiveQuotationTemplates(),
    getPublishedServices(),
    getSiteSettings(),
    searchParams,
  ]);

  return (
    <>
      <section className="relative overflow-hidden bg-navy-950 pb-24 pt-14 text-white sm:pb-28 sm:pt-18">
        <div className="bg-navy-grid pointer-events-none absolute inset-0 opacity-75" />
        {/* Subtle cinematic ambient glows */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-royal-600/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-0 h-80 w-80 rounded-full bg-gold-500/15 blur-3xl"
        />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <Badge variant="gold">Interactive Quotation Studio</Badge>
              <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
                Build your tailored{' '}
                <span className="bg-gradient-to-r from-sky-300 via-white to-gold-300 bg-clip-text text-transparent">
                  project quotation.
                </span>
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
                Combine one or multiple JUPLEX services in a single brief — from
                web &amp; software engineering to DTF printing and branding —
                preview indicative NGN pricing where available, and track every
                milestone live.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-slate-200 backdrop-blur-sm">
                <Layers className="h-3.5 w-3.5 text-gold-400" />
                Multi-Service Bundling
              </div>
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-slate-200 backdrop-blur-sm">
                <Sparkles className="h-3.5 w-3.5 text-sky-300" />
                Live NGN Estimates
              </div>
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-slate-200 backdrop-blur-sm">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                Private Tracking Portal
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="relative bg-gradient-to-b from-slate-100/80 via-slate-50 to-white pb-20 pt-2">
        <div className="relative z-10 mx-auto -mt-14 max-w-7xl px-4 sm:-mt-16 sm:px-6">
          <SmartQuoteWizard
            templates={templates}
            services={services}
            initialServiceSlug={query.service}
            initialTemplateSlug={query.template}
            whatsappNumber={settings.company_info.whatsapp_number}
          />
        </div>
      </section>
    </>
  );
}
