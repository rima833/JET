'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import {
  AlertCircle,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  FolderKanban,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  MessageSquare,
  RefreshCw,
  RotateCw,
  Send,
  ShieldCheck,
  Star,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import { cn, formatDate, formatDateTime, formatNGN } from '@/lib/utils';
import {
  CLIENT_PROJECT_STATUS_LABELS,
  MILESTONE_STATUS_LABELS,
  TRACKING_STATUS_LABELS,
  type ClientProjectStatus,
  type MilestoneStatus,
  type NotificationPreferences,
  type TrackingStatus,
  type VerifiedCustomerPortalPayload,
} from '@/types/database';

const MAIN_PROGRESS_STEPS: TrackingStatus[] = [
  'submitted',
  'under_review',
  'preparing_quotation',
  'quotation_sent',
  'accepted',
  'completed',
];

const RESEND_COOLDOWN_SECONDS = 60;

type PortalTab =
  | 'overview'
  | 'quotation'
  | 'project'
  | 'documents'
  | 'messages'
  | 'review';

function statusBadgeVariant(status: TrackingStatus) {
  switch (status) {
    case 'submitted':
      return 'slate';
    case 'under_review':
    case 'preparing_quotation':
      return 'royal';
    case 'awaiting_information':
    case 'quotation_sent':
      return 'gold';
    case 'accepted':
    case 'completed':
      return 'green';
    case 'rejected':
    case 'expired':
      return 'red';
  }
}

function projectBadgeVariant(status: ClientProjectStatus) {
  switch (status) {
    case 'confirmed':
    case 'in_progress':
      return 'royal';
    case 'awaiting_client':
    case 'on_hold':
      return 'gold';
    case 'completed':
      return 'green';
    case 'delayed':
    case 'cancelled':
      return 'red';
  }
}

function milestoneBadgeVariant(status: MilestoneStatus) {
  switch (status) {
    case 'pending':
      return 'slate';
    case 'in_progress':
      return 'royal';
    case 'completed':
      return 'green';
    case 'on_hold':
      return 'gold';
    case 'delayed':
      return 'red';
  }
}

function mapAccessError(code?: string): string | null {
  if (!code) return null;
  if (code === 'expired') {
    return 'Your secure access link has expired. Enter your reference number and email below to receive a fresh link.';
  }
  if (code === 'already_used') {
    return 'This single-use access link has already been used. Request a fresh verification link below.';
  }
  if (code === 'revoked') {
    return 'This access link was superseded by a newer request. Please use the latest email or request a new link.';
  }
  return 'Invalid access link. Enter your reference number and email below to verify securely.';
}

export function QuotationTrackerClient({
  initialRef = '',
  initialEmail = '',
  initialAccessError = '',
  whatsappNumber,
}: {
  initialRef?: string;
  initialEmail?: string;
  initialAccessError?: string;
  whatsappNumber: string;
}) {
  const [referenceNumber, setReferenceNumber] = useState(initialRef);
  const [email, setEmail] = useState(initialEmail);
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const digitRefs = useRef<Array<HTMLInputElement | null>>([]);

  const [phase, setPhase] = useState<'identify' | 'verify' | 'dashboard'>(
    'identify'
  );
  const [activeTab, setActiveTab] = useState<PortalTab>('overview');
  const hasMountedPhaseRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [verifyHint, setVerifyHint] = useState<string>('');
  const [error, setError] = useState<string | null>(
    mapAccessError(initialAccessError)
  );
  const [portalData, setPortalData] =
    useState<VerifiedCustomerPortalPayload | null>(null);

  // Decision, Message, Preferences & In-Portal Review states
  const [decisionModal, setDecisionModal] = useState<
    'accepted' | 'declined' | null
  >(null);
  const [decisionNote, setDecisionNote] = useState('');
  const [submittingDecision, setSubmittingDecision] = useState(false);
  const [questionText, setQuestionText] = useState('');
  const [sendingQuestion, setSendingQuestion] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);

  // In-portal review form (when completed project is eligible)
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [reviewExtra, setReviewExtra] = useState('');
  const [reviewDisplayName, setReviewDisplayName] = useState('');
  const [reviewCompany, setReviewCompany] = useState('');
  const [reviewConsent, setReviewConsent] = useState(true);
  const [submittingReview, setSubmittingReview] = useState(false);

  const code = digits.join('');

  const loadExistingSession = useCallback(async () => {
    try {
      const res = await fetch('/api/track-quotation/details', {
        cache: 'no-store',
      });
      if (res.ok) {
        const json = await res.json();
        if (json.verified && json.data) {
          const payload = json.data as VerifiedCustomerPortalPayload;
          setPortalData(payload);
          setReviewDisplayName(
            (prev) => prev || payload.quote.full_name || ''
          );
          setReviewCompany(
            (prev) => prev || payload.quote.company_name || ''
          );
          setPhase('dashboard');
        }
      }
    } catch {
      // Not verified yet
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadExistingSession();
  }, [loadExistingSession]);

  // Periodic background refresh fallback while viewing dashboard (every 45s)
  useEffect(() => {
    if (phase !== 'dashboard') return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadExistingSession();
      }
    }, 45000);
    return () => window.clearInterval(interval);
  }, [phase, loadExistingSession]);

  useEffect(() => {
    if (!hasMountedPhaseRef.current) {
      hasMountedPhaseRef.current = true;
      return;
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
    }
  }, [phase]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const sendVerificationCode = async (isResend = false) => {
    setError(null);
    if (isResend) setResending(true);
    else setBusy(true);

    try {
      const res = await fetch('/api/track-quotation/request-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          referenceNumber: referenceNumber.trim(),
          email: email.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Unable to send verification.');
      }

      setPhase('verify');
      setDigits(['', '', '', '', '', '']);
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setVerifyHint(
        json.method === 'link_and_code'
          ? 'Open the secure single-use access link in your email, or enter the 6-digit verification code below.'
          : 'Enter the 6-digit verification code sent to your email address.'
      );
      toast.success(
        isResend
          ? 'Fresh verification email sent.'
          : 'Verification sent to your email.'
      );
      window.setTimeout(() => digitRefs.current[0]?.focus(), 80);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setBusy(false);
      setResending(false);
    }
  };

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendVerificationCode(false);
  };

  const handleDigitChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    if (cleaned.length > 1) {
      const pasted = cleaned.slice(0, 6).split('');
      setDigits(Array.from({ length: 6 }, (_, i) => pasted[i] || ''));
      const focusIdx = Math.min(5, pasted.length - 1);
      window.setTimeout(() => digitRefs.current[focusIdx]?.focus(), 10);
      return;
    }

    setDigits((prev) => {
      const next = [...prev];
      next[index] = cleaned;
      return next;
    });

    if (index < 5) {
      digitRefs.current[index + 1]?.focus();
    }
  };

  const handleDigitKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      digitRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      digitRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      digitRefs.current[index + 1]?.focus();
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length !== 6) return;
    setError(null);
    setBusy(true);

    try {
      const res = await fetch('/api/track-quotation/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          referenceNumber: referenceNumber.trim(),
          email: email.trim(),
          code,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Verification failed.');
      }

      const payload = json.data as VerifiedCustomerPortalPayload;
      setPortalData(payload);
      setReviewDisplayName(payload.quote.full_name || '');
      setReviewCompany(payload.quote.company_name || '');
      setPhase('dashboard');
      setDigits(['', '', '', '', '', '']);
      toast.success('Email verified. Loading your portal.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRefresh = async () => {
    setBusy(true);
    await loadExistingSession();
    setBusy(false);
    toast.success('Portal synced with latest JUPLEX updates.');
  };

  const handleSignOut = async () => {
    await fetch('/api/track-quotation/details', { method: 'DELETE' });
    setPortalData(null);
    setPhase('identify');
    toast.info('Tracking session closed.');
  };

  const handleDecisionSubmit = async () => {
    if (!decisionModal) return;
    setSubmittingDecision(true);
    try {
      const res = await fetch('/api/track-quotation/decision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decision: decisionModal,
          note: decisionNote.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Could not record decision.');
      }
      setPortalData(json.data as VerifiedCustomerPortalPayload);
      setDecisionModal(null);
      setDecisionNote('');
      toast.success(
        decisionModal === 'accepted'
          ? 'Quotation accepted. Our team has been notified.'
          : 'Quotation declined.'
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Decision failed.');
    } finally {
      setSubmittingDecision(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (questionText.trim().length < 2) return;
    setSendingQuestion(true);
    try {
      const res = await fetch('/api/track-quotation/question', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: questionText.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Could not send message.');
      }
      setPortalData(json.data as VerifiedCustomerPortalPayload);
      setQuestionText('');
      toast.success('Message sent to your JUPLEX team.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Send failed.');
    } finally {
      setSendingQuestion(false);
    }
  };

  const handleTogglePreference = async (
    key: keyof NotificationPreferences,
    value: boolean
  ) => {
    if (!portalData) return;
    const nextPrefs = { ...portalData.preferences, [key]: value };
    setSavingPrefs(true);
    try {
      const res = await fetch('/api/track-quotation/preferences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextPrefs),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save preferences.');
      setPortalData(json.data as VerifiedCustomerPortalPayload);
      toast.success('Notification preference saved.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleSubmitPortalReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reviewText.trim().length < 10) {
      toast.error('Please write at least 10 characters for your testimonial.');
      return;
    }
    setSubmittingReview(true);
    try {
      const res = await fetch('/api/reviews/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rating: reviewRating,
          testimonial: reviewText.trim(),
          additional_feedback: reviewExtra.trim() || undefined,
          display_name: reviewDisplayName.trim() || undefined,
          company_name: reviewCompany.trim() || undefined,
          publication_consent: reviewConsent,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not submit review.');
      await loadExistingSession();
      toast.success(
        reviewConsent
          ? 'Thank you! Your review has been submitted for moderation.'
          : 'Thank you! Your private feedback has been recorded for our team.'
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Review submission failed.');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center sm:p-10">
        <Loader2 className="mx-auto h-7 w-7 animate-spin text-royal-600" />
        <p className="mt-3 text-sm text-slate-600">
          Checking verification session...
        </p>
      </div>
    );
  }

  // VERIFIED 6-TAB CUSTOMER LIFECYCLE PORTAL
  if (phase === 'dashboard' && portalData) {
    const {
      quote,
      timeline,
      documents,
      answers,
      project,
      milestones,
      messages,
      preferences,
      review,
      review_eligible,
    } = portalData;

    const isOfficialAvailable =
      quote.approved_amount !== null &&
      ['quotation_sent', 'accepted', 'rejected', 'expired', 'completed'].includes(
        quote.tracking_status
      );
    const canDecide = quote.tracking_status === 'quotation_sent' && !quote.is_cancelled;
    const officialDocs = documents.filter(
      (d) => d.document_type === 'official_quotation'
    );
    const whatsappUrl = buildWhatsAppUrl({
      phone: whatsappNumber,
      type: 'quote',
      serviceName: quote.service_name || undefined,
      referenceNumber: project?.project_reference || quote.reference_number,
    });
    const currentStageIndex = MAIN_PROGRESS_STEPS.indexOf(quote.tracking_status);

    const tabs: Array<{
      id: PortalTab;
      label: string;
      icon: typeof LayoutDashboard;
      badge?: string;
      visible: boolean;
    }> = [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard, visible: true },
      { id: 'quotation', label: 'Quotation', icon: FileCheck2, visible: true },
      {
        id: 'project',
        label: 'Project Progress',
        icon: FolderKanban,
        badge: project ? `${project.progress_percent}%` : undefined,
        visible: true,
      },
      {
        id: 'documents',
        label: 'Documents',
        icon: FileText,
        badge: documents.length > 0 ? String(documents.length) : undefined,
        visible: true,
      },
      {
        id: 'messages',
        label: 'Messages',
        icon: MessageSquare,
        badge: messages.length > 0 ? String(messages.length) : undefined,
        visible: true,
      },
      {
        id: 'review',
        label: 'Review',
        icon: Star,
        badge: review_eligible ? 'New' : undefined,
        visible: Boolean(review_eligible || review),
      },
    ];

    return (
      <div className="space-y-6">
        {/* Top Portal Identity & Status Header */}
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="bg-gradient-to-r from-navy-950 via-navy-900 to-royal-900 p-5 text-white sm:p-7">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-white/10 px-2.5 py-1 font-mono text-xs font-bold text-gold-300 ring-1 ring-white/15">
                    {quote.reference_number}
                  </span>
                  {project && (
                    <span className="rounded-lg bg-royal-500/30 px-2.5 py-1 font-mono text-xs font-bold text-sky-200 ring-1 ring-sky-400/30">
                      {project.project_reference}
                    </span>
                  )}
                  <Badge variant={statusBadgeVariant(quote.tracking_status)}>
                    {quote.is_cancelled
                      ? 'Cancelled'
                      : TRACKING_STATUS_LABELS[quote.tracking_status]}
                  </Badge>
                  {project && (
                    <Badge variant={projectBadgeVariant(project.status)}>
                      Project: {CLIENT_PROJECT_STATUS_LABELS[project.status]}
                    </Badge>
                  )}
                </div>

                <h2 className="mt-3 font-display text-xl font-extrabold tracking-tight sm:text-2xl">
                  {project?.title || quote.service_name || 'Quotation Request'}
                </h2>
                <p className="mt-1 break-words text-xs text-slate-300">
                  Client: <strong className="text-white">{quote.full_name}</strong>{' '}
                  &middot; Submitted {formatDateTime(quote.created_at)} &middot;{' '}
                  {quote.email}
                </p>
              </div>

              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRefresh}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15 cursor-pointer"
                >
                  <RefreshCw className={cn('h-3.5 w-3.5', busy && 'animate-spin')} />
                  Refresh
                </button>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp
                </a>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Exit
                </button>
              </div>
            </div>
          </div>

          {/* 6-Tab Responsive Navigation Bar */}
          <div className="flex gap-1.5 overflow-x-auto border-b border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-6">
            {tabs
              .filter((t) => t.visible)
              .map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      'inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all cursor-pointer',
                      active
                        ? 'bg-royal-600 text-white shadow-sm'
                        : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-royal-50 hover:text-royal-700'
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {tab.label}
                    {tab.badge && (
                      <span
                        className={cn(
                          'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                          active
                            ? 'bg-white/20 text-white'
                            : 'bg-royal-50 text-royal-700'
                        )}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
          </div>

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6 p-5 sm:p-7">
              {/* Quotation Stage Progress Strip */}
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Quotation Lifecycle Stage
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                  {MAIN_PROGRESS_STEPS.map((st, idx) => {
                    const isDone =
                      currentStageIndex >= idx &&
                      quote.tracking_status !== 'rejected' &&
                      quote.tracking_status !== 'expired';
                    const isCurrent = quote.tracking_status === st;
                    return (
                      <div
                        key={st}
                        className={cn(
                          'rounded-xl border px-3 py-2.5 text-xs font-semibold',
                          isCurrent
                            ? 'border-royal-600 bg-royal-50 text-royal-800'
                            : isDone
                              ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800'
                              : 'border-slate-200 bg-slate-50 text-slate-400'
                        )}
                      >
                        <div className="flex items-center gap-1.5">
                          <CheckCircle2
                            className={cn(
                              'h-3.5 w-3.5 shrink-0',
                              isCurrent
                                ? 'text-royal-600'
                                : isDone
                                  ? 'text-emerald-600'
                                  : 'text-slate-300'
                            )}
                          />
                          <span className="truncate">
                            {TRACKING_STATUS_LABELS[st]}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Project Progress Snapshot Banner if project exists */}
              {project && (
                <div className="rounded-2xl border border-royal-200 bg-gradient-to-r from-royal-50/80 via-white to-amber-50/40 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-royal-700">
                        Active Project Execution · {project.project_reference}
                      </div>
                      <div className="mt-1 font-display text-lg font-bold text-navy-900">
                        {project.title}
                      </div>
                      {project.customer_visible_summary && (
                        <p className="mt-1 text-xs text-slate-600">
                          {project.customer_visible_summary}
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-3xl font-extrabold text-royal-700">
                        {project.progress_percent}%
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('project')}
                        className="mt-1 text-xs font-bold text-royal-600 hover:underline cursor-pointer"
                      >
                        View Milestones &rarr;
                      </button>
                    </div>
                  </div>
                  <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-royal-600 to-gold-500 transition-all duration-500"
                      style={{ width: `${project.progress_percent}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Eligible Review Banner */}
              {review_eligible && (
                <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-gold-400/50 bg-amber-50/70 p-5 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-800">
                      <Star className="h-4 w-4 fill-gold-500 text-gold-500" />
                      Project Completed — Share Your Review
                    </div>
                    <p className="mt-1 text-sm text-slate-700">
                      Your project is complete! Tell us how JUPLEX performed
                      with a 1–5 star rating and testimonial.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="gold"
                    size="md"
                    onClick={() => setActiveTab('review')}
                  >
                    Rate &amp; Review Now
                  </Button>
                </div>
              )}

              {/* Latest Customer-Visible Update */}
              {quote.customer_visible_update && (
                <div className="rounded-2xl border border-royal-100 bg-royal-50/50 p-4 text-sm text-navy-900">
                  <div className="text-xs font-bold uppercase tracking-wider text-royal-700">
                    Latest Update from JUPLEX
                  </div>
                  <p className="mt-1 leading-relaxed">
                    {quote.customer_visible_update}
                  </p>
                </div>
              )}

              {/* Progress Timeline */}
              <div>
                <h3 className="font-display text-base font-bold text-navy-900">
                  Activity Timeline
                </h3>
                <ol className="relative mt-4 space-y-4 border-l-2 border-slate-200 pl-5">
                  {timeline.map((entry) => (
                    <li key={entry.id} className="relative">
                      <span
                        className={cn(
                          'absolute -left-[27px] top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full ring-4 ring-white',
                          entry.actor_type === 'customer'
                            ? 'bg-gold-500'
                            : 'bg-royal-600'
                        )}
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={statusBadgeVariant(entry.status)}>
                          {TRACKING_STATUS_LABELS[entry.status]}
                        </Badge>
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                          <Clock className="h-3 w-3" />
                          {formatDateTime(entry.created_at)}
                        </span>
                      </div>
                      {entry.public_message && (
                        <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                          {entry.public_message}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}

          {/* TAB 2: QUOTATION */}
          {activeTab === 'quotation' && (
            <div className="space-y-6 p-5 sm:p-7">
              {isOfficialAvailable ? (
                <div className="rounded-2xl border-2 border-royal-600 bg-white p-5 shadow-md sm:p-7">
                  <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                      <Badge variant="gold">Official Approved Quotation</Badge>
                      <div className="mt-3 font-mono text-3xl font-extrabold text-navy-900 sm:text-4xl">
                        {formatNGN(quote.approved_amount)}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                        {quote.approved_at && (
                          <span className="inline-flex items-center gap-1.5">
                            <FileCheck2 className="h-4 w-4 text-royal-600" />
                            Issued {formatDate(quote.approved_at)}
                          </span>
                        )}
                        {quote.valid_until && (
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar className="h-4 w-4 text-amber-600" />
                            Valid until {formatDate(quote.valid_until)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col gap-2.5 sm:flex-row">
                      <a
                        href="/api/track-quotation/pdf"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-navy-900 hover:border-royal-600 hover:text-royal-600"
                      >
                        <ExternalLink className="h-4 w-4" />
                        View PDF
                      </a>
                      <a
                        href="/api/track-quotation/pdf?download=1"
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 text-sm font-semibold text-white hover:bg-navy-800"
                      >
                        <Download className="h-4 w-4" />
                        Download PDF
                      </a>
                    </div>
                  </div>

                  {quote.terms_and_conditions && (
                    <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-700">
                      <div className="font-bold uppercase tracking-wider text-slate-500">
                        Terms &amp; Conditions
                      </div>
                      <p className="mt-1 whitespace-pre-wrap">
                        {quote.terms_and_conditions}
                      </p>
                    </div>
                  )}

                  {quote.payment_instructions && (
                    <div className="mt-4 rounded-xl border border-royal-100 bg-royal-50/60 p-4 text-xs leading-relaxed text-navy-900">
                      <div className="font-bold uppercase tracking-wider text-royal-700">
                        Payment Information
                      </div>
                      <p className="mt-1 whitespace-pre-wrap">
                        {quote.payment_instructions}
                      </p>
                    </div>
                  )}

                  {canDecide && (
                    <div className="mt-6 flex flex-col gap-4 border-t border-slate-100 pt-6 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-xs text-slate-600">
                        Viewing or downloading does not accept the quotation.
                        Submit your formal decision below:
                      </p>
                      <div className="flex flex-col gap-2.5 sm:flex-row">
                        <Button
                          type="button"
                          variant="primary"
                          size="md"
                          onClick={() => setDecisionModal('accepted')}
                        >
                          <ThumbsUp className="h-4 w-4" />
                          Accept Quotation
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="md"
                          onClick={() => setDecisionModal('declined')}
                        >
                          <ThumbsDown className="h-4 w-4" />
                          Decline
                        </Button>
                      </div>
                    </div>
                  )}

                  {quote.customer_decision && (
                    <div
                      className={cn(
                        'mt-5 rounded-xl border p-4 text-xs',
                        quote.customer_decision === 'accepted'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                          : 'border-red-200 bg-red-50 text-red-900'
                      )}
                    >
                      <strong>
                        Quotation{' '}
                        {quote.customer_decision === 'accepted'
                          ? 'Accepted'
                          : 'Declined'}
                      </strong>{' '}
                      on{' '}
                      {quote.customer_decision_at
                        ? formatDateTime(quote.customer_decision_at)
                        : 'record'}
                      {quote.customer_decision_note && (
                        <p className="mt-1 italic">
                          &ldquo;{quote.customer_decision_note}&rdquo;
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center">
                  <FileCheck2 className="mx-auto h-8 w-8 text-royal-500" />
                  <h3 className="mt-3 font-display text-base font-bold text-navy-900">
                    Official Quotation In Preparation
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">
                    Our specialists are evaluating your specifications. As soon
                    as your official NGN quotation is approved, it will appear
                    here with download and approval actions.
                  </p>
                </div>
              )}

              {/* Submitted Specifications */}
              <div className="rounded-2xl border border-slate-200 p-5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Your Submitted Project Brief
                </h3>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                  {quote.project_description}
                </p>
                {answers.length > 0 && (
                  <dl className="mt-4 divide-y divide-slate-100 border-t border-slate-100 pt-3 text-xs">
                    {answers.map((a, idx) => (
                      <div
                        key={idx}
                        className="flex flex-wrap justify-between gap-2 py-2"
                      >
                        <dt className="text-slate-500">{a.question_label}</dt>
                        <dd className="font-semibold text-navy-900">
                          {Array.isArray(a.answer_value)
                            ? a.answer_value.join(', ')
                            : typeof a.answer_value === 'object' &&
                                a.answer_value
                              ? (a.answer_value as { name?: string }).name ||
                                'Attached file'
                              : String(a.answer_value ?? '')}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: PROJECT PROGRESS & MILESTONES */}
          {activeTab === 'project' && (
            <div className="space-y-6 p-5 sm:p-7">
              {project ? (
                <>
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-royal-700">
                            {project.project_reference}
                          </span>
                          <Badge variant={projectBadgeVariant(project.status)}>
                            {CLIENT_PROJECT_STATUS_LABELS[project.status]}
                          </Badge>
                        </div>
                        <h3 className="mt-1.5 font-display text-lg font-bold text-navy-900">
                          {project.title}
                        </h3>
                        <div className="mt-1 flex flex-wrap gap-4 text-xs text-slate-500">
                          {project.start_date && (
                            <span>Started: {formatDate(project.start_date)}</span>
                          )}
                          {project.target_completion_date && (
                            <span>
                              Target Completion:{' '}
                              {formatDate(project.target_completion_date)}
                            </span>
                          )}
                          {project.completed_at && (
                            <span className="font-semibold text-emerald-700">
                              Completed: {formatDate(project.completed_at)}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          Weighted Progress
                        </div>
                        <div className="font-mono text-3xl font-extrabold text-royal-700">
                          {project.progress_percent}%
                        </div>
                      </div>
                    </div>
                    <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-royal-600 via-sky-500 to-gold-500 transition-all duration-500"
                        style={{ width: `${project.progress_percent}%` }}
                      />
                    </div>
                    {project.customer_visible_summary && (
                      <p className="mt-3 text-sm text-slate-700">
                        {project.customer_visible_summary}
                      </p>
                    )}
                  </div>

                  {/* Milestones List */}
                  <div>
                    <h4 className="font-display text-base font-bold text-navy-900">
                      Project Milestones ({milestones.length})
                    </h4>
                    {milestones.length === 0 ? (
                      <p className="mt-3 rounded-xl border border-slate-200 p-5 text-sm text-slate-500">
                        Your project manager is configuring delivery milestones.
                        Updates will appear here automatically.
                      </p>
                    ) : (
                      <ol className="mt-4 space-y-3">
                        {milestones.map((m, idx) => (
                          <li
                            key={m.id}
                            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="flex items-start gap-3">
                                <span
                                  className={cn(
                                    'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold',
                                    m.status === 'completed'
                                      ? 'bg-emerald-600 text-white'
                                      : m.status === 'in_progress'
                                        ? 'bg-royal-600 text-white'
                                        : 'bg-slate-100 text-slate-500'
                                  )}
                                >
                                  {m.status === 'completed' ? (
                                    <CheckCircle2 className="h-4 w-4" />
                                  ) : (
                                    idx + 1
                                  )}
                                </span>
                                <div>
                                  <div className="font-display text-sm font-bold text-navy-900">
                                    {m.title}
                                  </div>
                                  {m.description && (
                                    <p className="mt-0.5 text-xs text-slate-600">
                                      {m.description}
                                    </p>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                                  Weight: {m.progress_weight}%
                                </span>
                                <Badge variant={milestoneBadgeVariant(m.status)}>
                                  {MILESTONE_STATUS_LABELS[m.status]}
                                </Badge>
                              </div>
                            </div>

                            {m.customer_update && (
                              <div className="mt-3 rounded-xl bg-royal-50/70 px-3.5 py-2.5 text-xs text-navy-900">
                                <strong>Update:</strong> {m.customer_update}
                              </div>
                            )}

                            <div className="mt-2.5 flex flex-wrap gap-4 text-[11px] text-slate-500">
                              {m.start_date && (
                                <span>Start: {formatDate(m.start_date)}</span>
                              )}
                              {m.target_date && (
                                <span>Target: {formatDate(m.target_date)}</span>
                              )}
                              {m.completed_at && (
                                <span className="font-semibold text-emerald-700">
                                  Completed: {formatDateTime(m.completed_at)}
                                </span>
                              )}
                            </div>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                </>
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center">
                  <FolderKanban className="mx-auto h-8 w-8 text-slate-400" />
                  <h3 className="mt-3 font-display text-base font-bold text-navy-900">
                    Project Not Activated Yet
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">
                    Once your official quotation is accepted and our team
                    activates your project, live milestones and weighted
                    completion progress will appear right here.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: DOCUMENTS */}
          {activeTab === 'documents' && (
            <div className="space-y-4 p-5 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-base font-bold text-navy-900">
                  Official Quotation &amp; Project Documents
                </h3>
                {isOfficialAvailable && (
                  <a
                    href="/api/track-quotation/pdf?download=1"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-navy-800"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download Summary PDF
                  </a>
                )}
              </div>

              {officialDocs.length === 0 && documents.length === 0 ? (
                <p className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
                  No uploaded documents yet. Official quotation PDFs and shared
                  project files will appear here.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {documents.map((doc) => (
                    <a
                      key={doc.id}
                      href={`/api/track-quotation/pdf?documentId=${encodeURIComponent(doc.id)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition-all hover:border-royal-400 hover:bg-royal-50/40"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-royal-50 text-royal-600">
                          <FileText className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold text-navy-900">
                            {doc.file_name}
                          </div>
                          <div className="text-[11px] capitalize text-slate-500">
                            {doc.document_type.replace(/_/g, ' ')} &middot;{' '}
                            {formatDate(doc.created_at)}
                          </div>
                        </div>
                      </div>
                      <ExternalLink className="h-4 w-4 shrink-0 text-royal-600" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: MESSAGES & NOTIFICATION PREFERENCES */}
          {activeTab === 'messages' && (
            <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                <h3 className="font-display text-base font-bold text-navy-900">
                  Communication History
                </h3>

                <div className="max-h-96 space-y-3 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                  {messages.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-500">
                      No messages yet. Ask a question or share a clarification
                      below.
                    </p>
                  ) : (
                    messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={cn(
                          'rounded-2xl p-3.5 text-sm',
                          msg.sender_type === 'customer'
                            ? 'ml-6 bg-royal-600 text-white'
                            : 'mr-6 border border-slate-200 bg-white text-navy-900'
                        )}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] opacity-80">
                          <span className="font-bold">{msg.sender_name}</span>
                          <span>{formatDateTime(msg.created_at)}</span>
                        </div>
                        <p className="mt-1 whitespace-pre-wrap leading-relaxed">
                          {msg.body}
                        </p>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={handleSendMessage} className="space-y-3">
                  <textarea
                    rows={3}
                    value={questionText}
                    onChange={(e) => setQuestionText(e.target.value)}
                    placeholder="Write a message, ask a question, or request clarification..."
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    disabled={sendingQuestion || questionText.trim().length < 2}
                  >
                    {sendingQuestion ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    Send Message
                  </Button>
                </form>
              </div>

              {/* Notification Preferences */}
              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-royal-700">
                    <Bell className="h-4 w-4" />
                    Email Notification Preferences
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600">
                    Manage optional email alerts below. Essential security
                    links, official quotations, and critical project notices
                    always remain active.
                  </p>

                  <div className="mt-4 space-y-3">
                    {(
                      [
                        {
                          key: 'milestone_notifications',
                          label: 'Milestone Completed Alerts',
                          desc: 'Receive an email whenever a project milestone finishes.',
                        },
                        {
                          key: 'project_updates',
                          label: 'General Project Updates',
                          desc: 'Progress summaries posted by your JUPLEX team.',
                        },
                        {
                          key: 'review_reminders',
                          label: 'Review Invitations',
                          desc: 'Invitation to rate your experience after completion.',
                        },
                        {
                          key: 'marketing_emails',
                          label: 'Promotions & Announcements',
                          desc: 'Optional JUPLEX news and seasonal offers.',
                        },
                      ] as const
                    ).map((item) => (
                      <label
                        key={item.key}
                        className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3"
                      >
                        <div>
                          <div className="text-xs font-bold text-navy-900">
                            {item.label}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {item.desc}
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          disabled={savingPrefs}
                          checked={preferences[item.key]}
                          onChange={(e) =>
                            void handleTogglePreference(
                              item.key,
                              e.target.checked
                            )
                          }
                          className="mt-0.5 h-4 w-4 accent-royal-600"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: CUSTOMER REVIEW (WHEN ELIGIBLE OR SUBMITTED) */}
          {activeTab === 'review' && (
            <div className="p-5 sm:p-7">
              {review ? (
                <div className="mx-auto max-w-xl rounded-2xl border border-emerald-200 bg-emerald-50/50 p-6">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="green">
                      {review.status === 'approved'
                        ? 'Published Testimonial'
                        : review.status === 'private_feedback'
                          ? 'Private Feedback Recorded'
                          : 'Submitted for Moderation'}
                    </Badge>
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={cn(
                            'h-4 w-4',
                            i < review.rating
                              ? 'fill-gold-500 text-gold-500'
                              : 'text-slate-300'
                          )}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-navy-900">
                    &ldquo;{review.testimonial}&rdquo;
                  </p>
                  <p className="mt-3 text-xs text-slate-600">
                    Submitted by <strong>{review.display_name}</strong>
                    {review.company_name ? ` (${review.company_name})` : ''} on{' '}
                    {formatDateTime(review.created_at)}.
                  </p>
                </div>
              ) : review_eligible ? (
                <form
                  onSubmit={handleSubmitPortalReview}
                  className="mx-auto max-w-xl space-y-5"
                >
                  <div>
                    <Badge variant="gold">Project Completed</Badge>
                    <h3 className="mt-2 font-display text-xl font-bold text-navy-900">
                      Rate Your Experience with JUPLEX
                    </h3>
                    <p className="mt-1 text-xs text-slate-600">
                      Reviews are moderated before public publication and are
                      only published if you grant consent below.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                      Star Rating
                    </label>
                    <div className="mt-2 flex items-center gap-2">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setReviewRating(star)}
                          aria-label={`Rate ${star} out of 5 stars`}
                          className="rounded-lg p-1 transition-transform hover:scale-110 cursor-pointer"
                        >
                          <Star
                            className={cn(
                              'h-8 w-8',
                              star <= reviewRating
                                ? 'fill-gold-500 text-gold-500'
                                : 'text-slate-300'
                            )}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-800">
                      Your Testimonial <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      rows={4}
                      required
                      value={reviewText}
                      onChange={(e) => setReviewText(e.target.value)}
                      placeholder="Share how JUPLEX delivered your project..."
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-800">
                      Additional Private Feedback (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={reviewExtra}
                      onChange={(e) => setReviewExtra(e.target.value)}
                      placeholder="Any private suggestions for our team..."
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Display Name
                      </label>
                      <input
                        type="text"
                        value={reviewDisplayName}
                        onChange={(e) => setReviewDisplayName(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Company / Role (Optional)
                      </label>
                      <input
                        type="text"
                        value={reviewCompany}
                        onChange={(e) => setReviewCompany(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                    <input
                      type="checkbox"
                      checked={reviewConsent}
                      onChange={(e) => setReviewConsent(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-royal-600"
                    />
                    <span className="text-slate-700">
                      <strong className="text-navy-900">
                        I consent to JUPLEX publishing my testimonial publicly
                      </strong>{' '}
                      on its website after moderation. If unchecked, your
                      feedback stays strictly private for internal quality
                      improvement.
                    </span>
                  </label>

                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    disabled={submittingReview}
                  >
                    {submittingReview ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    Submit Review
                  </Button>
                </form>
              ) : null}
            </div>
          )}
        </div>

        {/* Decision Confirmation Modal */}
        {decisionModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/65 p-4 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
              <h3 className="font-display text-lg font-bold text-navy-900">
                {decisionModal === 'accepted'
                  ? 'Confirm Quotation Acceptance'
                  : 'Confirm Quotation Decline'}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                {decisionModal === 'accepted'
                  ? `You are accepting official quotation ${quote.reference_number} for ${formatNGN(quote.approved_amount)}. Our team will activate your project workspace.`
                  : `You are declining official quotation ${quote.reference_number}. You may optionally share feedback below.`}
              </p>
              <textarea
                rows={3}
                value={decisionNote}
                onChange={(e) => setDecisionNote(e.target.value)}
                placeholder="Optional note or preferred kick-off date..."
                className="mt-4 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="mt-5 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDecisionModal(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant={decisionModal === 'accepted' ? 'primary' : 'danger'}
                  disabled={submittingDecision}
                  onClick={handleDecisionSubmit}
                >
                  {submittingDecision && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  {decisionModal === 'accepted'
                    ? 'Confirm Acceptance'
                    : 'Confirm Decline'}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // UNVERIFIED IDENTIFICATION & 6-BOX OTP / ACCESS LINK VERIFICATION CARD
  return (
    <div className="mx-auto w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
      <div className="inline-flex items-center gap-2 rounded-full bg-royal-50 px-3 py-1 text-xs font-semibold text-royal-700">
        <Lock className="h-3.5 w-3.5 shrink-0" />
        Secure Verification
      </div>

      <h2 className="mt-3 font-display text-xl font-bold text-navy-900 sm:text-2xl">
        {phase === 'identify'
          ? 'Track Your Quotation & Project'
          : 'Check Your Email'}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
        {phase === 'identify'
          ? 'Enter your quotation reference number and the email address used when submitting your request.'
          : verifyHint ||
            'Open the secure access link sent to your email, or enter the 6-digit verification code below.'}
      </p>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {phase === 'identify' ? (
        <form onSubmit={handleRequestCode} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="track-ref"
              className="block text-sm font-semibold text-slate-800"
            >
              Quotation Reference Number
            </label>
            <input
              id="track-ref"
              type="text"
              required
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value.toUpperCase())}
              placeholder="JX-QT-2026-48291"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-3 font-mono text-sm uppercase focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="track-email"
              className="block text-sm font-semibold text-slate-800"
            >
              Email Address
            </label>
            <input
              id="track-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="w-full"
            disabled={busy}
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShieldCheck className="h-4 w-4" />
            )}
            Send Verification Link &amp; Code
          </Button>
        </form>
      ) : (
        <form onSubmit={handleVerifyCode} className="mt-5 space-y-5">
          <div className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-2">
              <Mail className="h-4 w-4 shrink-0 text-royal-600" />
              <span className="truncate font-medium text-navy-900">{email}</span>
            </div>
            <span className="font-mono font-bold text-royal-700">
              {referenceNumber}
            </span>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800">
              6-Digit Verification Code
            </label>
            <div
              className="mt-2 grid grid-cols-6 gap-2 sm:gap-3"
              onPaste={(e) => {
                const text = e.clipboardData.getData('text').replace(/\D/g, '');
                if (text.length >= 2) {
                  e.preventDefault();
                  const pasted = text.slice(0, 6).split('');
                  setDigits(Array.from({ length: 6 }, (_, i) => pasted[i] || ''));
                  window.setTimeout(
                    () =>
                      digitRefs.current[Math.min(5, pasted.length - 1)]?.focus(),
                    10
                  );
                }
              }}
            >
              {digits.map((d, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    digitRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                  maxLength={6}
                  aria-label={`Verification digit ${idx + 1}`}
                  value={d}
                  onChange={(e) => handleDigitChange(idx, e.target.value)}
                  onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                  className="h-12 w-full rounded-xl border border-slate-300 bg-white text-center font-mono text-xl font-bold text-navy-900 transition-all focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20 sm:h-14 sm:text-2xl"
                />
              ))}
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="w-full"
            disabled={busy || code.length !== 6}
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <KeyRound className="h-4 w-4" />
            )}
            Verify &amp; Open Portal
          </Button>

          <div className="flex flex-col items-center justify-between gap-2.5 border-t border-slate-100 pt-4 text-xs sm:flex-row">
            <button
              type="button"
              disabled={resending || cooldown > 0}
              onClick={() => sendVerificationCode(true)}
              className="inline-flex items-center gap-1.5 font-semibold text-royal-600 transition-colors hover:text-royal-700 disabled:cursor-not-allowed disabled:text-slate-400 cursor-pointer"
            >
              <RotateCw
                className={cn('h-3.5 w-3.5', resending && 'animate-spin')}
              />
              {resending
                ? 'Sending fresh verification...'
                : cooldown > 0
                  ? `Resend in ${cooldown}s`
                  : 'Resend access link & code'}
            </button>

            <button
              type="button"
              onClick={() => {
                setPhase('identify');
                setDigits(['', '', '', '', '', '']);
                setError(null);
              }}
              className="font-medium text-slate-500 hover:text-navy-900 cursor-pointer"
            >
              Change reference or email
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
