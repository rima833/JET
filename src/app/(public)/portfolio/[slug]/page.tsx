import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, Calendar, Info, Tag } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { buttonVariants } from '@/components/ui/Button';
import { getProjectBySlug } from '@/lib/data';
import { formatDate } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const project = await getProjectBySlug(slug);
  if (!project) return { title: 'Project Not Found' };

  return {
    title: project.title,
    description: project.description.slice(0, 160),
  };
}

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const project = await getProjectBySlug(slug);

  if (!project) {
    notFound();
  }

  const galleryImages = Array.from(
    new Set([
      ...(project.cover_image ? [project.cover_image] : []),
      ...project.gallery,
    ])
  );

  return (
    <>
      <section className="relative overflow-hidden bg-navy-950 py-16 text-white">
        <div className="bg-navy-grid pointer-events-none absolute inset-0" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <Link
            href="/portfolio"
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Portfolio
          </Link>

          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            <Badge variant="royal">{project.category}</Badge>
            {project.is_sample && (
              <Badge variant="gold">Illustrative Capability Showcase</Badge>
            )}
          </div>

          <h1 className="mt-4 max-w-4xl font-display text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
            {project.title}
          </h1>

          <div className="mt-5 flex flex-wrap items-center gap-6 text-sm text-slate-300">
            <span className="inline-flex items-center gap-2">
              <Tag className="h-4 w-4 text-gold-400" />
              {project.category}
            </span>
            {project.completion_date && (
              <span className="inline-flex items-center gap-2">
                <Calendar className="h-4 w-4 text-gold-400" />
                Completed {formatDate(project.completion_date)}
              </span>
            )}
          </div>
        </div>
      </section>

      <section className="bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          {project.is_sample && (
            <div className="mb-8 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
              <p>
                <strong>Sample Showcase Notice:</strong> This entry illustrates
                JUPLEX Engineering Technologies&apos; service capabilities and
                uses representative artwork. Completed client engagements are
                published directly by JUPLEX administrators without this notice.
              </p>
            </div>
          )}

          {/* Primary Image */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-navy-900">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={project.cover_image || '/images/hero-engineering.svg'}
              alt={project.title}
              className="aspect-[16/9] max-h-[540px] w-full object-cover"
            />
          </div>

          <div className="mt-12 grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <h2 className="font-display text-2xl font-bold text-navy-900">
                Project Overview
              </h2>
              <div className="mt-4 whitespace-pre-line text-base leading-relaxed text-slate-600">
                {project.description}
              </div>

              {galleryImages.length > 1 && (
                <div className="mt-12">
                  <h3 className="font-display text-xl font-bold text-navy-900">
                    Project Gallery
                  </h3>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    {galleryImages.map((imgUrl, idx) => (
                      <div
                        key={`${imgUrl}-${idx}`}
                        className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={imgUrl}
                          alt={`${project.title} — visual ${idx + 1}`}
                          className="aspect-[16/10] w-full object-cover"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <aside className="lg:col-span-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
                <h3 className="font-display text-lg font-bold text-navy-900">
                  Interested in something similar?
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Request a tailored quotation for your organisation or personal
                  project in {project.category}.
                </p>
                <div className="mt-6 flex flex-col gap-3">
                  <Link
                    href="/request-quote"
                    className={buttonVariants({ variant: 'primary', size: 'md' })}
                  >
                    Request a Quotation
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/contact"
                    className={buttonVariants({ variant: 'outline', size: 'md' })}
                  >
                    Contact Our Team
                  </Link>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </>
  );
}
