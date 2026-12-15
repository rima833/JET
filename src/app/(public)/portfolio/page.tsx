import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { PortfolioGallery } from '@/components/portfolio/PortfolioGallery';
import { Badge } from '@/components/ui/Badge';
import { buttonVariants } from '@/components/ui/Button';
import { getPublishedProjects } from '@/lib/data';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Portfolio & Our Work',
  description:
    'Browse JUPLEX Engineering Technologies published projects and capability showcases across IT, branding, DTF printing, and digital development.',
};

export default async function PortfolioPage() {
  const projects = await getPublishedProjects();

  return (
    <>
      <section className="relative overflow-hidden bg-navy-950 py-20 text-white">
        <div className="bg-navy-grid pointer-events-none absolute inset-0" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <Badge variant="gold">Our Work</Badge>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
            Portfolio &amp; Capability Showcases
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-300">
            Explore published work managed directly by our team. Any illustrative
            capability showcases are clearly labeled separately from completed
            client engagements.
          </p>
        </div>
      </section>

      <section className="bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <PortfolioGallery projects={projects} />

          <div className="mt-16 flex flex-col items-start justify-between gap-6 rounded-2xl border border-slate-200 bg-slate-50 p-8 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-2xl font-bold text-navy-900">
                Planning a similar project?
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Share your goals and specifications for a clear quotation from
                JUPLEX Engineering Technologies.
              </p>
            </div>
            <Link
              href="/request-quote"
              className={buttonVariants({ variant: 'primary', size: 'md' })}
            >
              Request a Quote
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
