'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  GitCompareArrows,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { ServiceIcon } from '@/components/brand/ServiceIcon';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonVariants } from '@/components/ui/Button';
import { findMatchingServices } from '@/lib/service-finder';
import { cn } from '@/lib/utils';
import type { Service, ServiceCategoryRecord } from '@/types/database';

const EXAMPLE_PROMPTS = [
  'Fix my slow laptop',
  'Print football jerseys with names',
  'Build an online business website',
  'Design a company logo and flyers',
  'Brand corporate souvenirs & mugs',
];

interface ServiceExplorerClientProps {
  categories: ServiceCategoryRecord[];
  services: Service[];
}

export function ServiceExplorerClient({
  categories,
  services,
}: ServiceExplorerClientProps) {
  const [query, setQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState(false);

  const finderResults = useMemo(() => {
    if (query.trim().length < 2) return null;
    return findMatchingServices(query, services, 6);
  }, [query, services]);

  const filteredServices = useMemo(() => {
    if (selectedCategoryId === 'all') return services;
    const cat = categories.find((c) => c.id === selectedCategoryId);
    return services.filter(
      (s) =>
        s.category_id === selectedCategoryId ||
        (cat && s.category.toLowerCase().includes(cat.name.split(' ')[0].toLowerCase()))
    );
  }, [services, categories, selectedCategoryId]);

  const comparedServices = useMemo(
    () => services.filter((s) => compareIds.includes(s.id)),
    [services, compareIds]
  );

  const toggleCompare = (serviceId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(serviceId)) {
        return prev.filter((id) => id !== serviceId);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), serviceId];
      }
      return [...prev, serviceId];
    });
  };

  return (
    <div className="space-y-16">
      {/* SMART SERVICE FINDER */}
      <section className="-mt-8">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-navy-950/8 sm:p-8">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-royal-600">
            <Sparkles className="h-4 w-4 text-gold-500" />
            Smart Service Finder
          </div>
          <h2 className="mt-2 font-display text-2xl font-extrabold text-navy-900 sm:text-3xl">
            What would you like JUPLEX to help you with?
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Describe your project or problem in plain language and we will match
            you with the right published JUPLEX services.
          </p>

          <div className="relative mt-5">
            <Search className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. I need 40 custom branded polo shirts, or my laptop screen is broken..."
              aria-label="Describe what you would like JUPLEX to help you with"
              className="w-full rounded-xl border border-slate-300 bg-slate-50/70 py-3.5 pr-11 pl-12 text-sm text-navy-900 placeholder:text-slate-400 focus:border-royal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-royal-600/20 sm:text-base"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Example quick prompts */}
          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-400">Try:</span>
            {EXAMPLE_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => setQuery(prompt)}
                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-royal-300 hover:bg-royal-50 hover:text-royal-700 cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Live Smart Finder Matches */}
          <AnimatePresence>
            {finderResults && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="mt-6 border-t border-slate-100 pt-6">
                  {finderResults.length === 0 ? (
                    <div className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-slate-50 p-5 sm:flex-row sm:items-center">
                      <div>
                        <div className="font-display text-sm font-bold text-navy-900">
                          No exact match found for &ldquo;{query}&rdquo;
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          You can submit a custom multi-service brief directly
                          through our Smart Quotation Wizard.
                        </p>
                      </div>
                      <Link
                        href="/request-a-quote?template=other-services"
                        className={buttonVariants({ variant: 'primary', size: 'sm' })}
                      >
                        Request Custom Quote
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  ) : (
                    <div>
                      <div className="mb-3 flex items-center justify-between text-xs font-semibold text-slate-500">
                        <span>
                          Recommended JUPLEX Services ({finderResults.length})
                        </span>
                      </div>
                      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {finderResults.map(({ service, matchedTerms }) => (
                          <div
                            key={service.id}
                            className="flex flex-col justify-between rounded-2xl border border-royal-100 bg-royal-50/40 p-4"
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-navy-900 text-gold-400">
                                  <ServiceIcon
                                    name={service.icon}
                                    className="h-4 w-4"
                                  />
                                </span>
                                <span className="text-[11px] font-semibold text-royal-700">
                                  {service.category}
                                </span>
                              </div>
                              <h3 className="mt-3 font-display text-base font-bold text-navy-900">
                                {service.title}
                              </h3>
                              <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                                {service.short_description}
                              </p>
                              {matchedTerms.length > 0 && (
                                <div className="mt-2.5 flex flex-wrap gap-1">
                                  {matchedTerms.map((term) => (
                                    <span
                                      key={term}
                                      className="rounded-md bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600 border border-slate-200"
                                    >
                                      {term}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>

                            <div className="mt-4 flex items-center gap-2 pt-3 border-t border-royal-100">
                              <Link
                                href={`/services/${service.slug}`}
                                className={buttonVariants({
                                  variant: 'outline',
                                  size: 'sm',
                                })}
                              >
                                Learn More
                              </Link>
                              <Link
                                href={`/request-a-quote?service=${encodeURIComponent(service.slug)}`}
                                className={buttonVariants({
                                  variant: 'primary',
                                  size: 'sm',
                                })}
                              >
                                Request Quote
                              </Link>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      {/* SERVICE CATEGORIES SHOWCASE */}
      <section>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <Badge variant="royal">Core Service Divisions</Badge>
            <h2 className="mt-3 font-display text-3xl font-bold text-navy-900">
              Explore by Category
            </h2>
          </div>
          {selectedCategoryId !== 'all' && (
            <button
              type="button"
              onClick={() => setSelectedCategoryId('all')}
              className="text-xs font-semibold text-royal-600 hover:underline cursor-pointer"
            >
              Show All Categories ({services.length})
            </button>
          )}
        </div>

        <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((cat) => {
            const active = selectedCategoryId === cat.id;
            const count = services.filter((s) => s.category_id === cat.id).length;
            return (
              <motion.button
                key={cat.id}
                type="button"
                whileHover={{ y: -4 }}
                transition={{ duration: 0.2 }}
                onClick={() => {
                  setSelectedCategoryId(active ? 'all' : cat.id);
                  document
                    .getElementById('service-catalog-grid')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className={cn(
                  'group flex flex-col overflow-hidden rounded-2xl border text-left transition-all cursor-pointer',
                  active
                    ? 'border-royal-600 bg-royal-50/40 ring-2 ring-royal-600/20 shadow-lg'
                    : 'border-slate-200 bg-white hover:border-royal-300 hover:shadow-lg hover:shadow-navy-900/6'
                )}
              >
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-navy-950">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={cat.image_url || '/images/hero-engineering.svg'}
                    alt={cat.name}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute top-3 left-3 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-navy-950/85 text-gold-400 backdrop-blur-sm">
                    <ServiceIcon name={cat.icon} className="h-4 w-4" />
                  </div>
                </div>
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <h3 className="font-display text-lg font-bold text-navy-900">
                      {cat.name}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                      {cat.short_description}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between text-xs font-semibold text-royal-600">
                    <span>
                      {active ? 'Showing Division' : `View Services (${count})`}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* SERVICE CARDS GRID */}
      <section id="service-catalog-grid" className="scroll-mt-24">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-navy-900 sm:text-3xl">
              {selectedCategoryId === 'all'
                ? 'All Published Services'
                : categories.find((c) => c.id === selectedCategoryId)?.name ||
                  'Services'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Select any service to explore process, gallery, and FAQs—or compare
              up to 3 services side-by-side.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategoryId('all')}
              className={cn(
                'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                selectedCategoryId === 'all'
                  ? 'bg-royal-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:border-royal-300'
              )}
            >
              All ({services.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategoryId(cat.id)}
                className={cn(
                  'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                  selectedCategoryId === cat.id
                    ? 'bg-royal-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:border-royal-300'
                )}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 grid gap-7 md:grid-cols-2 lg:grid-cols-3">
          {filteredServices.map((service) => {
            const isCompared = compareIds.includes(service.id);
            return (
              <article
                key={service.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-royal-300 hover:shadow-xl hover:shadow-navy-900/8"
              >
                <div className="relative aspect-[16/10] overflow-hidden bg-navy-950">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={service.image_url || '/images/hero-engineering.svg'}
                    alt={service.title}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-navy-950/85 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                    <ServiceIcon
                      name={service.icon}
                      className="h-3.5 w-3.5 text-gold-400"
                    />
                    {service.category}
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleCompare(service.id)}
                    className={cn(
                      'absolute top-3 right-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold backdrop-blur-sm transition-colors cursor-pointer',
                      isCompared
                        ? 'bg-gold-500 text-navy-950'
                        : 'bg-navy-950/70 text-slate-200 hover:bg-royal-600 hover:text-white'
                    )}
                  >
                    {isCompared ? (
                      <>
                        <Check className="h-3 w-3" />
                        Comparing
                      </>
                    ) : (
                      <>
                        <GitCompareArrows className="h-3 w-3" />
                        Compare
                      </>
                    )}
                  </button>
                </div>

                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <h3 className="font-display text-lg font-bold text-navy-900 transition-colors group-hover:text-royal-600">
                      <Link href={`/services/${service.slug}`}>
                        {service.title}
                      </Link>
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                      {service.short_description}
                    </p>
                    {service.features.length > 0 && (
                      <ul className="mt-4 space-y-1.5 border-t border-slate-100 pt-4">
                        {service.features.slice(0, 3).map((f) => (
                          <li
                            key={f}
                            className="flex items-start gap-2 text-xs text-slate-700"
                          >
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-royal-600" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4">
                    <Link
                      href={`/services/${service.slug}`}
                      className={buttonVariants({ variant: 'outline', size: 'sm' })}
                    >
                      Learn More
                    </Link>
                    <Link
                      href={`/request-a-quote?service=${encodeURIComponent(service.slug)}`}
                      className={buttonVariants({ variant: 'primary', size: 'sm' })}
                    >
                      Request Quote
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* FLOATING COMPARE BAR */}
      <AnimatePresence>
        {comparedServices.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            className="fixed inset-x-4 bottom-4 z-40 mx-auto max-w-3xl rounded-2xl border border-navy-700 bg-navy-950/95 p-4 text-white shadow-2xl backdrop-blur-md"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-gold-400">
                  <GitCompareArrows className="h-4 w-4" />
                  Compare ({comparedServices.length}/3):
                </span>
                {comparedServices.map((s) => (
                  <span
                    key={s.id}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-xs"
                  >
                    <span className="max-w-[140px] truncate">{s.title}</span>
                    <button
                      type="button"
                      onClick={() => toggleCompare(s.id)}
                      aria-label={`Remove ${s.title}`}
                      className="text-slate-300 hover:text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="gold"
                  size="sm"
                  onClick={() => setCompareModalOpen(true)}
                >
                  Compare Side-by-Side
                </Button>
                <button
                  type="button"
                  onClick={() => setCompareIds([])}
                  className="text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* COMPARISON MODAL */}
      {compareModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="font-display text-xl font-bold text-navy-900">
                  Service Comparison
                </h2>
                <p className="text-xs text-slate-500">
                  Compare deliverables, benefits, and launch directly into the
                  quotation wizard.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCompareModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 grid gap-5 md:grid-cols-3">
              {comparedServices.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 p-5"
                >
                  <div>
                    <Badge variant="royal">{s.category}</Badge>
                    <h3 className="mt-2.5 font-display text-base font-bold text-navy-900">
                      {s.title}
                    </h3>
                    <p className="mt-1.5 text-xs text-slate-600">
                      {s.short_description}
                    </p>

                    <div className="mt-4">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Key Deliverables
                      </div>
                      <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                        {s.features.slice(0, 4).map((f) => (
                          <li key={f} className="flex items-start gap-1.5">
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-royal-600" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {s.benefits.length > 0 && (
                      <div className="mt-4">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Benefits
                        </div>
                        <ul className="mt-2 space-y-1 text-xs text-slate-600">
                          {s.benefits.slice(0, 3).map((b) => (
                            <li key={b}>&bull; {b}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <div className="mt-6 flex flex-col gap-2 border-t border-slate-100 pt-4">
                    <Link
                      href={`/request-a-quote?service=${encodeURIComponent(s.slug)}`}
                      className={buttonVariants({ variant: 'primary', size: 'sm' })}
                    >
                      Request Quotation
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <Link
                      href={`/services/${s.slug}`}
                      className={buttonVariants({ variant: 'outline', size: 'sm' })}
                    >
                      Full Details
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
