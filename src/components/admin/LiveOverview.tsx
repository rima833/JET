'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Award,
  Briefcase,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  FolderKanban,
  Inbox,
  MailWarning,
  MessageSquareText,
  Rocket,
  SlidersHorizontal,
  Sparkles,
  Star,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Badge } from '@/components/ui/Badge';
import { cn, formatDateTime, formatNGN } from '@/lib/utils';
import type { AdminActivityLog, Enquiry, QuoteRequest } from '@/types/database';

interface OverviewStats {
  totalEnquiries: number;
  newEnquiries: number;
  totalQuotes: number;
  pendingQuotes: number;
  acceptedQuotes: number;
  activeClientProjects: number;
  completedClientProjects: number;
  pendingReviews: number;
  publishedTestimonials: number;
  failedEmails: number;
  publishedServices: number;
  totalProjects: number;
}

interface LiveOverviewProps {
  initialStats: OverviewStats;
  initialEnquiries: Enquiry[];
  initialQuotes: QuoteRequest[];
  initialLogs: AdminActivityLog[];
}

export function LiveOverview({
  initialStats,
  initialEnquiries,
  initialQuotes,
  initialLogs,
}: LiveOverviewProps) {
  const [stats, setStats] = useState<OverviewStats>(initialStats);
  const [recentEnquiries, setRecentEnquiries] =
    useState<Enquiry[]>(initialEnquiries);
  const [recentQuotes, setRecentQuotes] = useState<QuoteRequest[]>(initialQuotes);

  const refreshLiveData = useCallback(async () => {
    const supabase = createClient();
    const [
      { count: totalEnquiries },
      { count: newEnquiries },
      { count: totalQuotes },
      { count: pendingQuotes },
      { count: acceptedQuotes },
      { count: activeClientProjects },
      { count: completedClientProjects },
      { count: pendingReviews },
      { count: publishedTestimonials },
      { count: failedEmails },
      { count: publishedServices },
      { count: totalProjects },
      { data: enquiries },
      { data: quotes },
    ] = await Promise.all([
      supabase.from('enquiries').select('*', { count: 'exact', head: true }),
      supabase
        .from('enquiries')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'new'),
      supabase.from('quote_requests').select('*', { count: 'exact', head: true }),
      supabase
        .from('quote_requests')
        .select('*', { count: 'exact', head: true })
        .in('tracking_status', [
          'submitted',
          'under_review',
          'awaiting_information',
          'preparing_quotation',
        ]),
      supabase
        .from('quote_requests')
        .select('*', { count: 'exact', head: true })
        .eq('tracking_status', 'accepted'),
      supabase
        .from('client_projects')
        .select('*', { count: 'exact', head: true })
        .not('status', 'in', '(completed,cancelled)'),
      supabase
        .from('client_projects')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'completed'),
      supabase
        .from('reviews')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pending_review'),
      supabase
        .from('testimonials')
        .select('*', { count: 'exact', head: true })
        .eq('is_published', true),
      supabase
        .from('email_notifications')
        .select('*', { count: 'exact', head: true })
        .in('status', ['failed', 'bounced']),
      supabase
        .from('services')
        .select('*', { count: 'exact', head: true })
        .eq('is_published', true),
      supabase.from('projects').select('*', { count: 'exact', head: true }),
      supabase
        .from('enquiries')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5),
      supabase
        .from('quote_requests')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5),
    ]);

    setStats({
      totalEnquiries: totalEnquiries ?? 0,
      newEnquiries: newEnquiries ?? 0,
      totalQuotes: totalQuotes ?? 0,
      pendingQuotes: pendingQuotes ?? 0,
      acceptedQuotes: acceptedQuotes ?? 0,
      activeClientProjects: activeClientProjects ?? 0,
      completedClientProjects: completedClientProjects ?? 0,
      pendingReviews: pendingReviews ?? 0,
      publishedTestimonials: publishedTestimonials ?? 0,
      failedEmails: failedEmails ?? 0,
      publishedServices: publishedServices ?? 0,
      totalProjects: totalProjects ?? 0,
    });

    if (enquiries) setRecentEnquiries(enquiries as Enquiry[]);
    if (quotes) setRecentQuotes(quotes as QuoteRequest[]);
  }, []);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel('juplex-overview-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'enquiries' },
        () => {
          void refreshLiveData();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'quote_requests' },
        () => {
          void refreshLiveData();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'client_projects' },
        () => {
          void refreshLiveData();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'reviews' },
        () => {
          void refreshLiveData();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'email_notifications' },
        () => {
          void refreshLiveData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [refreshLiveData]);

  const statCards = [
    {
      label: 'Pending Quotations',
      value: stats.pendingQuotes,
      sub: `${stats.totalQuotes} total quote requests`,
      icon: Clock,
      href: '/admin/quotes',
      accent: 'text-amber-700 bg-amber-50 ring-amber-200/70',
      bar: 'from-gold-500 to-amber-300',
    },
    {
      label: 'Accepted Quotations',
      value: stats.acceptedQuotes,
      sub: 'Ready for project activation',
      icon: CheckCircle2,
      href: '/admin/quotes',
      accent: 'text-emerald-700 bg-emerald-50 ring-emerald-200/70',
      bar: 'from-emerald-600 to-teal-400',
    },
    {
      label: 'Active Client Projects',
      value: stats.activeClientProjects,
      sub: `${stats.completedClientProjects} completed deliveries`,
      icon: Rocket,
      href: '/admin/projects',
      accent: 'text-royal-600 bg-royal-50 ring-royal-100',
      bar: 'from-royal-600 to-sky-400',
    },
    {
      label: 'Pending Reviews',
      value: stats.pendingReviews,
      sub: `${stats.publishedTestimonials} published testimonials`,
      icon: Award,
      href: '/admin/reviews',
      accent: 'text-amber-700 bg-amber-50 ring-amber-200/70',
      bar: 'from-gold-500 to-orange-400',
    },
    {
      label: 'Failed / Bounced Emails',
      value: stats.failedEmails,
      sub: 'Resend outbox delivery monitor',
      icon: stats.failedEmails > 0 ? MailWarning : AlertTriangle,
      href: '/admin/emails',
      accent:
        stats.failedEmails > 0
          ? 'text-red-700 bg-red-50 ring-red-200'
          : 'text-emerald-700 bg-emerald-50 ring-emerald-200/70',
      bar:
        stats.failedEmails > 0
          ? 'from-red-600 to-rose-400'
          : 'from-emerald-600 to-teal-400',
    },
    {
      label: 'New Enquiries',
      value: stats.newEnquiries,
      sub: `${stats.totalEnquiries} total enquiries`,
      icon: Inbox,
      href: '/admin/enquiries',
      accent: 'text-navy-900 bg-slate-100 ring-slate-200',
      bar: 'from-navy-900 to-royal-600',
    },
    {
      label: 'Published Services',
      value: stats.publishedServices,
      sub: 'Live in Service Explorer',
      icon: Briefcase,
      href: '/admin/services',
      accent: 'text-royal-600 bg-royal-50 ring-royal-100',
      bar: 'from-royal-500 to-indigo-400',
    },
    {
      label: 'Portfolio Showcase',
      value: stats.totalProjects,
      sub: `${stats.publishedTestimonials} verified testimonials`,
      icon: FolderKanban,
      href: '/admin/portfolio',
      accent: 'text-navy-900 bg-slate-100 ring-slate-200',
      bar: 'from-slate-800 to-royal-500',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Executive Command Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-navy-800 bg-gradient-to-br from-navy-950 via-navy-900 to-royal-950 p-6 text-white shadow-xl shadow-navy-950/15 sm:p-8">
        <div className="bg-navy-grid pointer-events-none absolute inset-0 opacity-60" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-royal-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-12 h-56 w-56 rounded-full bg-gold-500/15 blur-3xl"
        />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/30 bg-gold-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-gold-300">
              <Sparkles className="h-3 w-3" />
              JUPLEX Operations Center
            </div>
            <h1 className="mt-3 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              Real-Time Business Overview
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-slate-300">
              Live customer enquiries, quotation pipeline, and CMS controls
              synced directly with Supabase.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/admin/projects"
              className="inline-flex items-center gap-2 rounded-xl bg-royal-600 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-royal-900/40 transition-all hover:bg-royal-500"
            >
              <Rocket className="h-4 w-4 text-gold-300" />
              Client Projects
            </Link>
            <Link
              href="/admin/reviews"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-sm transition-colors hover:bg-white/15"
            >
              <Star className="h-4 w-4 text-gold-300" />
              Moderate Reviews
            </Link>
            <Link
              href="/admin/quotation-builder"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
            >
              <SlidersHorizontal className="h-4 w-4 text-sky-300" />
              Quotation Builder
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className="group relative flex items-start justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-royal-300 hover:shadow-lg hover:shadow-navy-950/6"
            >
              <div
                aria-hidden="true"
                className={cn(
                  'pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r opacity-75 transition-opacity group-hover:opacity-100',
                  card.bar
                )}
              />
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {card.label}
                </p>
                <p className="mt-2 font-display text-3xl font-extrabold tabular-nums text-navy-900">
                  {card.value}
                </p>
                <p className="mt-1.5 flex items-center gap-1 text-xs text-slate-500">
                  <span>{card.sub}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-royal-600 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
                </p>
              </div>
              <div
                className={cn(
                  'flex h-11 w-11 items-center justify-center rounded-xl ring-1',
                  card.accent
                )}
              >
                <Icon className="h-5 w-5" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Recent Activity Columns */}
      <div className="grid gap-6 xl:grid-cols-2">
        {/* Recent Quote Requests */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-6 py-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-royal-50 text-royal-600">
                <FileSpreadsheet className="h-4 w-4" />
              </span>
              <h2 className="font-display text-base font-bold text-navy-900">
                Recent Quotation Requests
              </h2>
            </div>
            <Link
              href="/admin/quotes"
              className="inline-flex items-center gap-1 text-xs font-bold text-royal-600 hover:text-royal-700"
            >
              Manage all
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentQuotes.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-slate-500">
                No quotation requests submitted yet.
              </p>
            ) : (
              recentQuotes.map((quote) => (
                <Link
                  key={quote.id}
                  href="/admin/quotes"
                  className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 transition-colors hover:bg-slate-50/80"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-royal-700">
                        {quote.reference_number}
                      </span>
                      <Badge
                        variant={
                          quote.status === 'pending'
                            ? 'gold'
                            : quote.status === 'accepted'
                              ? 'green'
                              : quote.status === 'rejected'
                                ? 'red'
                                : 'royal'
                        }
                      >
                        {quote.status}
                      </Badge>
                    </div>
                    <p className="mt-1 truncate text-sm font-bold text-navy-900">
                      {quote.full_name}
                      {quote.company_name ? ` — ${quote.company_name}` : ''}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {quote.service_name} &middot;{' '}
                      {formatDateTime(quote.created_at)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 px-3 py-1.5 text-right font-mono text-xs font-bold text-navy-900">
                    {quote.quoted_amount !== null
                      ? formatNGN(quote.quoted_amount)
                      : 'Pending quote'}
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>

        {/* Recent Enquiries */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-6 py-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                <MessageSquareText className="h-4 w-4" />
              </span>
              <h2 className="font-display text-base font-bold text-navy-900">
                Recent Customer Enquiries
              </h2>
            </div>
            <Link
              href="/admin/enquiries"
              className="inline-flex items-center gap-1 text-xs font-bold text-royal-600 hover:text-royal-700"
            >
              Manage all
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentEnquiries.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-slate-500">
                No enquiries submitted yet.
              </p>
            ) : (
              recentEnquiries.map((enq) => (
                <Link
                  key={enq.id}
                  href="/admin/enquiries"
                  className="flex items-start justify-between gap-3 px-6 py-4 transition-colors hover:bg-slate-50/80"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-royal-700">
                        {enq.reference_number}
                      </span>
                      <Badge
                        variant={
                          enq.status === 'new'
                            ? 'gold'
                            : enq.status === 'resolved'
                              ? 'green'
                              : 'slate'
                        }
                      >
                        {enq.status.replace('_', ' ')}
                      </Badge>
                    </div>
                    <p className="mt-1 truncate text-sm font-bold text-navy-900">
                      {enq.subject}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {enq.full_name} ({enq.email}) &middot;{' '}
                      {formatDateTime(enq.created_at)}
                    </p>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Audit Activity Logs */}
      {initialLogs.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
          <div className="flex items-center gap-2.5 border-b border-slate-100 bg-slate-50/70 px-6 py-4">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-200/70 text-navy-900">
              <Activity className="h-4 w-4" />
            </span>
            <h2 className="font-display text-base font-bold text-navy-900">
              Recent Admin Activity
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {initialLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 px-6 py-3.5 text-xs"
              >
                <div className="text-slate-700">
                  <span className="font-bold text-navy-900">
                    {log.actor_email || 'Staff'}
                  </span>{' '}
                  — {log.summary}
                </div>
                <span className="font-mono text-[11px] text-slate-400">
                  {formatDateTime(log.created_at)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
