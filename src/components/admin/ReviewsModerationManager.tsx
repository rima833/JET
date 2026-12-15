'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  CheckCircle2,
  EyeOff,
  FolderKanban,
  HelpCircle,
  Loader2,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  XCircle,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatDateTime } from '@/lib/utils';
import type {
  ClientProject,
  CustomerRecord,
  CustomerReview,
  ReviewStatus,
} from '@/types/database';

type FilterTab =
  | 'all'
  | 'pending_review'
  | 'approved'
  | 'private_feedback'
  | 'clarification_requested'
  | 'rejected'
  | 'featured';

const STATUS_BADGE: Record<
  ReviewStatus,
  { label: string; variant: 'gold' | 'green' | 'red' | 'slate' | 'royal' }
> = {
  pending_review: { label: 'Pending Review', variant: 'gold' },
  approved: { label: 'Approved & Published', variant: 'green' },
  private_feedback: { label: 'Private Feedback', variant: 'slate' },
  clarification_requested: { label: 'Clarification Requested', variant: 'royal' },
  rejected: { label: 'Rejected', variant: 'red' },
};

export function ReviewsModerationManager({
  initialReviews,
  projects,
  customers,
}: {
  initialReviews: CustomerReview[];
  projects: Array<
    Pick<ClientProject, 'id' | 'project_reference' | 'title' | 'service_name'>
  >;
  customers: Array<
    Pick<CustomerRecord, 'id' | 'full_name' | 'email' | 'company_name'>
  >;
}) {
  const [reviews, setReviews] = useState<CustomerReview[]>(initialReviews);
  const [tab, setTab] = useState<FilterTab>('pending_review');
  const [search, setSearch] = useState('');
  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const projectMap = useMemo(() => {
    const m = new Map<string, (typeof projects)[number]>();
    projects.forEach((p) => m.set(p.id, p));
    return m;
  }, [projects]);

  const customerMap = useMemo(() => {
    const m = new Map<string, (typeof customers)[number]>();
    customers.forEach((c) => m.set(c.id, c));
    return m;
  }, [customers]);

  const counts = useMemo(
    () => ({
      all: reviews.length,
      pending_review: reviews.filter((r) => r.status === 'pending_review').length,
      approved: reviews.filter((r) => r.status === 'approved').length,
      private_feedback: reviews.filter((r) => r.status === 'private_feedback')
        .length,
      clarification_requested: reviews.filter(
        (r) => r.status === 'clarification_requested'
      ).length,
      rejected: reviews.filter((r) => r.status === 'rejected').length,
      featured: reviews.filter((r) => r.is_featured).length,
    }),
    [reviews]
  );

  const filtered = useMemo(() => {
    return reviews.filter((r) => {
      if (tab === 'featured' && !r.is_featured) return false;
      if (tab !== 'all' && tab !== 'featured' && r.status !== tab) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      const proj = projectMap.get(r.project_id);
      return (
        r.display_name.toLowerCase().includes(q) ||
        (r.company_name || '').toLowerCase().includes(q) ||
        r.service_name.toLowerCase().includes(q) ||
        r.testimonial.toLowerCase().includes(q) ||
        (proj?.project_reference || '').toLowerCase().includes(q)
      );
    });
  }, [reviews, tab, search, projectMap]);

  const runAction = async (
    reviewId: string,
    action: 'approve' | 'reject' | 'clarify' | 'feature' | 'unfeature' | 'unpublish'
  ) => {
    setBusyId(`${reviewId}:${action}`);
    try {
      const res = await fetch('/api/admin/reviews/moderate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reviewId,
          action,
          note: noteById[reviewId]?.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Action failed.');

      const updated = json.review as CustomerReview;
      setReviews((prev) =>
        prev.map((r) => (r.id === updated.id ? updated : r))
      );

      if (action === 'approve') {
        toast.success(
          json.email?.sent
            ? 'Review approved, published publicly & confirmation email sent!'
            : 'Review approved & published publicly on the website!'
        );
      } else if (action === 'clarify') {
        toast.success('Clarification request recorded & email queued.');
      } else if (action === 'reject') {
        toast.success('Review marked as rejected and kept off public pages.');
      } else if (action === 'unpublish') {
        toast.success('Testimonial unpublished and moved back to pending.');
      } else {
        toast.success('Featured status updated.');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Moderation failed.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-navy-900">
          Customer Reviews &amp; Testimonial Moderation
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Review verified customer ratings from completed projects. Reviews are
          never auto-published — approval requires explicit customer publication
          consent and keeps the customer&rsquo;s exact wording intact.
        </p>
      </div>

      {/* Tabs + Search */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['pending_review', 'Pending Review'],
              ['approved', 'Approved'],
              ['private_feedback', 'Private Feedback'],
              ['clarification_requested', 'Clarification'],
              ['rejected', 'Rejected'],
              ['featured', 'Featured'],
              ['all', 'All'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                tab === key
                  ? 'bg-royal-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {label} ({counts[key]})
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer, service, project reference, or review wording..."
            className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-10 text-sm focus:border-royal-600 focus:outline-none"
          />
        </div>
      </div>

      {/* Review Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <ShieldCheck className="mx-auto h-9 w-9 text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-navy-900">
            No reviews in this queue
          </p>
          <p className="mt-1 text-xs text-slate-500">
            When completed projects receive customer feedback via their secure
            review links, they will appear here for moderation.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((rev) => {
            const proj = projectMap.get(rev.project_id);
            const cust = customerMap.get(rev.customer_id);
            const badge = STATUS_BADGE[rev.status];

            return (
              <div
                key={rev.id}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                  <div className="flex items-start gap-3">
                    {rev.avatar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={rev.avatar_url}
                        alt={rev.display_name}
                        className="h-11 w-11 rounded-full object-cover ring-2 ring-royal-100"
                      />
                    ) : (
                      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-navy-900 text-sm font-bold text-white">
                        {rev.display_name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-navy-900">
                          {rev.display_name}
                        </span>
                        {rev.company_name && (
                          <span className="text-xs text-slate-500">
                            · {rev.company_name}
                          </span>
                        )}
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                        {rev.is_featured && (
                          <Badge variant="gold">Featured</Badge>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        <span>{rev.service_name}</span>
                        {proj && (
                          <Link
                            href={`/admin/projects?project=${proj.id}`}
                            className="inline-flex items-center gap-1 font-mono font-semibold text-royal-600 hover:underline"
                          >
                            <FolderKanban className="h-3.5 w-3.5" />
                            {proj.project_reference}
                          </Link>
                        )}
                        {cust && <span>{cust.email}</span>}
                        <span>Submitted {formatDateTime(rev.created_at)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Rating + Consent Pill */}
                  <div className="flex flex-col items-end gap-1.5">
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`h-4 w-4 ${
                            i < rev.rating
                              ? 'fill-gold-500 text-gold-500'
                              : 'fill-slate-200 text-slate-200'
                          }`}
                        />
                      ))}
                    </div>
                    {rev.publication_consent ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                        <ShieldCheck className="h-3 w-3" />
                        Publication Consent Granted
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                        <Lock className="h-3 w-3" />
                        Private Only (No Public Consent)
                      </span>
                    )}
                  </div>
                </div>

                {/* Exact Customer Testimonial */}
                <div className="mt-4 space-y-3">
                  <blockquote className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm leading-relaxed text-slate-800">
                    &ldquo;{rev.testimonial}&rdquo;
                  </blockquote>

                  {rev.additional_feedback && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3 text-xs text-amber-950">
                      <strong className="uppercase tracking-wider text-[10px] text-amber-800">
                        Private Internal Feedback:
                      </strong>
                      <p className="mt-1">{rev.additional_feedback}</p>
                    </div>
                  )}

                  {/* Moderation Note Input */}
                  <div>
                    <input
                      type="text"
                      value={noteById[rev.id] ?? ''}
                      onChange={(e) =>
                        setNoteById((prev) => ({
                          ...prev,
                          [rev.id]: e.target.value,
                        }))
                      }
                      placeholder="Optional moderation note or clarification message for customer..."
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-royal-600 focus:outline-none"
                    />
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {rev.status !== 'approved' && (
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        disabled={
                          !rev.publication_consent || busyId !== null
                        }
                        title={
                          !rev.publication_consent
                            ? 'Customer did not grant publication consent'
                            : 'Approve and publish publicly'
                        }
                        onClick={() => runAction(rev.id, 'approve')}
                      >
                        {busyId === `${rev.id}:approve` ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        Approve &amp; Publish
                      </Button>
                    )}

                    {rev.status === 'approved' && (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busyId !== null}
                          onClick={() =>
                            runAction(
                              rev.id,
                              rev.is_featured ? 'unfeature' : 'feature'
                            )
                          }
                        >
                          <Sparkles className="h-3.5 w-3.5 text-gold-600" />
                          {rev.is_featured ? 'Remove Featured' : 'Feature'}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busyId !== null}
                          onClick={() => runAction(rev.id, 'unpublish')}
                        >
                          <EyeOff className="h-3.5 w-3.5" />
                          Unpublish
                        </Button>
                      </>
                    )}

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busyId !== null}
                      onClick={() => runAction(rev.id, 'clarify')}
                    >
                      {busyId === `${rev.id}:clarify` ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <HelpCircle className="h-3.5 w-3.5 text-royal-600" />
                      )}
                      Request Clarification
                    </Button>

                    {rev.status !== 'rejected' && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busyId !== null}
                        onClick={() => runAction(rev.id, 'reject')}
                      >
                        <XCircle className="h-3.5 w-3.5 text-red-600" />
                        Reject
                      </Button>
                    )}
                  </div>

                  {/* Moderation History */}
                  {Array.isArray(rev.moderation_history) &&
                    rev.moderation_history.length > 0 && (
                      <div className="border-t border-slate-100 pt-3">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Moderation Audit Trail
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-2">
                          {rev.moderation_history.map((h, i) => (
                            <span
                              key={i}
                              className="rounded-md bg-slate-100 px-2 py-1 text-[11px] text-slate-600"
                            >
                              <strong>{h.action}</strong> ({h.status}) ·{' '}
                              {formatDateTime(h.at)}
                              {h.actor ? ` · ${h.actor}` : ''}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
