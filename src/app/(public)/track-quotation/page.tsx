import type { Metadata } from 'next';
import { QuotationTrackerClient } from '@/components/tracking/QuotationTrackerClient';
import { Badge } from '@/components/ui/Badge';
import { getSiteSettings } from '@/lib/data';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Track Your Quotation',
  description:
    'Verify your email to securely track quotation progress, download your official JUPLEX quotation PDF, and submit your decision online.',
};

export default async function TrackQuotationPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string; email?: string; access_error?: string }>;
}) {
  const [settings, query] = await Promise.all([
    getSiteSettings(),
    searchParams,
  ]);

  return (
    <>
      <section className="relative overflow-hidden bg-navy-950 py-12 text-white sm:py-16">
        <div className="bg-navy-grid pointer-events-none absolute inset-0" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <Badge variant="gold">Client Tracking Portal</Badge>
          <h1 className="mt-3 max-w-3xl font-display text-3xl font-extrabold tracking-tight sm:mt-4 sm:text-5xl">
            Track Your Quotation &amp; Project
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300 sm:mt-4 sm:text-lg">
            Review official NGN quotations, monitor live project milestones,
            exchange messages with JUPLEX, and share feedback once your project
            is complete.
          </p>
        </div>
      </section>

      <section className="bg-slate-50 py-10 sm:py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <QuotationTrackerClient
            initialRef={query.ref || ''}
            initialEmail={query.email || ''}
            initialAccessError={query.access_error || ''}
            whatsappNumber={settings.company_info.whatsapp_number}
          />
        </div>
      </section>
    </>
  );
}
