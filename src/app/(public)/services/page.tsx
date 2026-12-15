import type { Metadata } from 'next';
import { ServiceExplorerClient } from '@/components/services/ServiceExplorerClient';
import { Badge } from '@/components/ui/Badge';
import {
  getPublishedServiceCategories,
  getPublishedServices,
} from '@/lib/data';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Services Explorer',
  description:
    'Discover JUPLEX Engineering Technologies services in Abuja: IT support & computer repair, graphics & multimedia, DTF & commercial printing, and web & software development.',
};

export default async function ServicesPage() {
  const [categories, services] = await Promise.all([
    getPublishedServiceCategories(),
    getPublishedServices(),
  ]);

  return (
    <>
      <section className="relative overflow-hidden bg-navy-950 pb-24 pt-18 text-white">
        <div className="bg-navy-grid pointer-events-none absolute inset-0" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <Badge variant="gold">Interactive Service Explorer</Badge>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
            Integrated technology, creative, print, and software services.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
            Search in plain language, browse our four core divisions, compare
            capabilities side-by-side, and launch straight into a tailored
            quotation request.
          </p>
        </div>
      </section>

      <section className="bg-slate-50 pb-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <ServiceExplorerClient categories={categories} services={services} />
        </div>
      </section>
    </>
  );
}
