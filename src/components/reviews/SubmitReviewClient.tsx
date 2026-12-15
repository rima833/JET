'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Sparkles,
  Star,
  Upload,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { formatDate } from '@/lib/utils';

interface ReviewPreview {
  valid: boolean;
  error_code?: string;
  project_reference?: string;
  project_title?: string;
  service_name?: string;
  completed_at?: string | null;
  customer_name?: string;
  company_name?: string | null;
}

const STAR_LABELS = [
  '',
  'Needs major improvement',
  'Below expectations',
  'Good overall experience',
  'Very satisfied',
  'Exceptional engineering & delivery!',
];

export function SubmitReviewClient({ initialToken }: { initialToken: string }) {
  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState<ReviewPreview | null>(null);
  const [usingSessionFallback, setUsingSessionFallback] = useState(false);

  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [testimonial, setTestimonial] = useState('');
  const [additionalFeedback, setAdditionalFeedback] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [publicationConsent, setPublicationConsent] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [submittedState, setSubmittedState] = useState<{
    status: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        if (initialToken) {
          const res = await fetch(
            `/api/reviews/preview?token=${encodeURIComponent(initialToken)}`
          );
          const data = (await res.json()) as ReviewPreview;
          if (!active) return;
          setPreview(data);
          if (data.valid) {
            setDisplayName(data.customer_name || '');
            setCompanyName(data.company_name || '');
          }
          return;
        }

        // Fallback: check if customer already has a verified portal session for a completed project
        const portalRes = await fetch('/api/track-quotation/details');
        if (portalRes.ok) {
          const portal = await portalRes.json();
          if (!active) return;
          if (portal?.review_eligible && portal?.project) {
            setUsingSessionFallback(true);
            setPreview({
              valid: true,
              project_reference: portal.project.project_reference,
              project_title: portal.project.title,
              service_name: portal.project.service_name,
              completed_at: portal.project.completed_at,
              customer_name: portal.quote?.full_name || '',
              company_name: portal.quote?.company_name || '',
            });
            setDisplayName(portal.quote?.full_name || '');
            setCompanyName(portal.quote?.company_name || '');
            return;
          }
        }

        if (active) {
          setPreview({ valid: false, error_code: 'missing_token' });
        }
      } catch {
        if (active) {
          setPreview({ valid: false, error_code: 'server_error' });
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [initialToken]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      if (initialToken) fd.append('token', initialToken);

      const res = await fetch('/api/reviews/upload-avatar', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Image upload failed.');
      setAvatarUrl(data.url);
      toast.success('Profile photo / logo uploaded.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (testimonial.trim().length < 10) {
      toast.error('Please share at least a brief sentence (10+ characters).');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/reviews/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: initialToken || undefined,
          rating,
          testimonial: testimonial.trim(),
          additional_feedback: additionalFeedback.trim() || null,
          display_name: displayName.trim() || null,
          company_name: companyName.trim() || null,
          avatar_url: avatarUrl || null,
          publication_consent: publicationConsent,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Unable to submit review.');
      }
      setSubmittedState({
        status: json.status,
        message: json.message,
      });
      toast.success('Thank you for your feedback!');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Submission failed.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center shadow-sm">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-royal-600" />
        <p className="mt-3 text-sm font-medium text-slate-600">
          Verifying your secure review invitation...
        </p>
      </div>
    );
  }

  if (submittedState) {
    return (
      <div className="overflow-hidden rounded-3xl border border-emerald-200 bg-white shadow-xl">
        <div className="bg-gradient-to-r from-navy-950 via-navy-900 to-royal-900 px-6 py-8 text-center text-white sm:px-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-extrabold sm:text-3xl">
            Thank You for Reviewing JUPLEX!
          </h1>
          <p className="mx-auto mt-2 max-w-lg text-sm text-slate-300">
            {submittedState.message}
          </p>
        </div>
        <div className="p-6 text-center sm:p-8">
          <div className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-4 py-1.5 text-xs font-semibold text-navy-900">
            <ShieldCheck className="h-4 w-4 text-royal-600" />
            {submittedState.status === 'pending_review'
              ? 'Status: Pending Moderation Before Publication'
              : 'Status: Recorded as Private Internal Feedback'}
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link href="/track-quotation">
              <Button variant="outline">Back to Tracking Portal</Button>
            </Link>
            <Link href="/">
              <Button variant="primary">Explore JUPLEX</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!preview?.valid) {
    const code = preview?.error_code;
    const messageMap: Record<string, { title: string; body: string }> = {
      already_submitted: {
        title: 'Review Already Submitted',
        body: 'We have already received your feedback for this completed project. Thank you for partnering with JUPLEX Engineering Technologies!',
      },
      already_used: {
        title: 'Invitation Link Already Used',
        body: 'This single-use review link has already been redeemed. If you need assistance, please reach out to our team.',
      },
      expired: {
        title: 'Review Link Expired',
        body: 'For security, this review invitation link has expired. You can sign in on the Quotation Tracking Portal or ask our team to send a fresh invitation.',
      },
      revoked: {
        title: 'Newer Invitation Issued',
        body: 'This review link was superseded by a newer invitation. Please check your inbox for the most recent link.',
      },
    };
    const info = messageMap[code || ''] || {
      title: 'Verified Review Invitation Required',
      body: 'To ensure every JUPLEX testimonial is genuine, reviews can only be submitted through a project completion invitation link or your verified tracking portal session.',
    };

    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-12">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-display text-2xl font-bold text-navy-900">
          {info.title}
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
          {info.body}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/track-quotation">
            <Button variant="primary">Open Tracking Portal</Button>
          </Link>
          <Link href="/contact">
            <Button variant="outline">Contact JUPLEX</Button>
          </Link>
        </div>
      </div>
    );
  }

  const activeStars = hoverRating || rating;

  return (
    <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl">
      {/* Premium Branded Header */}
      <div className="bg-gradient-to-br from-navy-950 via-navy-900 to-royal-900 px-6 py-8 text-white sm:px-10">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/30 bg-gold-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-gold-300">
          <Sparkles className="h-3.5 w-3.5" />
          Verified Client Review
        </div>
        <h1 className="mt-3 font-display text-2xl font-extrabold sm:text-3xl">
          How Did We Deliver on Your Project?
        </h1>
        <p className="mt-2 text-sm text-slate-300">
          Your honest feedback helps JUPLEX Engineering Technologies maintain
          engineering excellence and helps future clients choose with confidence.
        </p>

        {/* Project Summary Strip */}
        <div className="mt-5 grid gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 text-xs sm:grid-cols-3">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              Project Reference
            </div>
            <div className="mt-0.5 font-mono font-bold text-gold-300">
              {preview.project_reference}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              Service Delivered
            </div>
            <div className="mt-0.5 font-semibold text-white">
              {preview.service_name}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              Completed
            </div>
            <div className="mt-0.5 font-semibold text-white">
              {preview.completed_at
                ? formatDate(preview.completed_at)
                : 'Completed'}
            </div>
          </div>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-6 p-6 sm:p-10">
        {usingSessionFallback && (
          <div className="rounded-xl border border-royal-100 bg-royal-50/60 px-4 py-2.5 text-xs font-medium text-royal-800">
            Authenticated via your active JUPLEX Tracking Portal session.
          </div>
        )}

        {/* Interactive Accessible 1–5 Star Selector */}
        <div>
          <label className="block text-sm font-bold text-navy-900">
            Overall Rating <span className="text-red-500">*</span>
          </label>
          <div
            role="radiogroup"
            aria-label="Star rating from 1 to 5"
            className="mt-2 flex flex-wrap items-center gap-2"
          >
            {[1, 2, 3, 4, 5].map((value) => {
              const filled = value <= activeStars;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={rating === value}
                  aria-label={`${value} ${value === 1 ? 'star' : 'stars'}`}
                  onClick={() => setRating(value)}
                  onMouseEnter={() => setHoverRating(value)}
                  onMouseLeave={() => setHoverRating(0)}
                  className="rounded-xl p-1.5 transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-royal-500 cursor-pointer"
                >
                  <Star
                    className={`h-9 w-9 transition-colors ${
                      filled
                        ? 'fill-gold-500 text-gold-500'
                        : 'fill-slate-100 text-slate-300'
                    }`}
                  />
                </button>
              );
            })}
            <span className="ml-2 text-sm font-semibold text-navy-900">
              {activeStars}/5 — {STAR_LABELS[activeStars]}
            </span>
          </div>
        </div>

        {/* Written Testimonial */}
        <div>
          <label
            htmlFor="review-testimonial"
            className="block text-sm font-bold text-navy-900"
          >
            Your Review / Testimonial <span className="text-red-500">*</span>
          </label>
          <p className="mt-0.5 text-xs text-slate-500">
            Tell us about quality, communication, turnaround speed, or the final
            result.
          </p>
          <textarea
            id="review-testimonial"
            required
            minLength={10}
            maxLength={2500}
            rows={4}
            value={testimonial}
            onChange={(e) => setTestimonial(e.target.value)}
            placeholder="Share your experience working with JUPLEX Engineering Technologies..."
            className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm focus:border-royal-600 focus:ring-2 focus:ring-royal-600/15 focus:outline-none"
          />
        </div>

        {/* Optional Private Feedback */}
        <div>
          <label
            htmlFor="review-private"
            className="block text-sm font-bold text-navy-900"
          >
            Additional Feedback for Our Team (Optional — Kept Private)
          </label>
          <textarea
            id="review-private"
            maxLength={2000}
            rows={2}
            value={additionalFeedback}
            onChange={(e) => setAdditionalFeedback(e.target.value)}
            placeholder="Any internal suggestions for how we can serve you even better next time?"
            className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:border-royal-600 focus:outline-none"
          />
        </div>

        {/* Display Name & Company */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="review-display-name"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600"
            >
              Display Name (Optional)
            </label>
            <input
              id="review-display-name"
              type="text"
              maxLength={120}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="How your name should appear"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-royal-600 focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="review-company"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600"
            >
              Company / Organisation (Optional)
            </label>
            <input
              id="review-company"
              type="text"
              maxLength={140}
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="e.g. Acme Ventures Abuja"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-royal-600 focus:outline-none"
            />
          </div>
        </div>

        {/* Optional Avatar / Company Logo Upload */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt="Uploaded avatar"
                  className="h-12 w-12 rounded-full object-cover ring-2 ring-royal-200"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-navy-900 text-sm font-bold text-white">
                  {(displayName || preview.customer_name || 'J')
                    .charAt(0)
                    .toUpperCase()}
                </div>
              )}
              <div>
                <div className="text-xs font-bold text-navy-900">
                  Profile Photo or Company Logo (Optional)
                </div>
                <div className="text-[11px] text-slate-500">
                  JPG, PNG, or WEBP up to 3 MB
                </div>
              </div>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-navy-900 hover:bg-slate-50">
              {uploadingAvatar ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5 text-royal-600" />
              )}
              {avatarUrl ? 'Replace Image' : 'Upload Image'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarUpload}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        {/* Explicit Publication Consent */}
        <div className="rounded-2xl border border-royal-200 bg-royal-50/40 p-4">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={publicationConsent}
              onChange={(e) => setPublicationConsent(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-royal-600"
            />
            <span className="text-xs leading-relaxed text-slate-700">
              <strong className="text-navy-900">
                I consent to JUPLEX Engineering Technologies publishing my star
                rating, display name, company name (if provided), and written
                testimonial on its public website after moderation.
              </strong>{' '}
              All submitted reviews are moderated before publication. If you
              uncheck this box, your review will remain strictly private for
              internal service improvement.
            </span>
          </label>
        </div>

        <div className="flex justify-end pt-2">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={submitting}
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            Submit Verified Review
          </Button>
        </div>
      </form>
    </div>
  );
}
