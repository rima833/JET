'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  Ban,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  FolderKanban,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  Rocket,
  Save,
  Search,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatDate, formatDateTime, formatNGN } from '@/lib/utils';
import {
  TRACKING_STATUS_LABELS,
  TRACKING_STATUS_LIST,
  type ClientProject,
  type CustomerMessage,
  type QuotationDocument,
  type QuoteRequest,
  type QuoteRequestAnswer,
  type QuoteStatusHistoryEntry,
  type TrackingStatus,
  type UserRole,
} from '@/types/database';

function trackingBadgeVariant(status: TrackingStatus) {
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

export function QuotesManager({
  initialQuotes,
  userRole,
}: {
  initialQuotes: QuoteRequest[];
  userRole: UserRole;
}) {
  const router = useRouter();
  const [quotes, setQuotes] = useState<QuoteRequest[]>(initialQuotes);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [serviceFilter, setServiceFilter] = useState<string>('all');

  const [selected, setSelected] = useState<QuoteRequest | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [answers, setAnswers] = useState<QuoteRequestAnswer[]>([]);
  const [history, setHistory] = useState<QuoteStatusHistoryEntry[]>([]);
  const [documents, setDocuments] = useState<QuotationDocument[]>([]);
  const [messages, setMessages] = useState<CustomerMessage[]>([]);
  const [linkedProject, setLinkedProject] = useState<ClientProject | null>(null);

  // Editable fields
  const [editStatus, setEditStatus] = useState<TrackingStatus>('submitted');
  const [editAmount, setEditAmount] = useState('');
  const [editValidUntil, setEditValidUntil] = useState('');
  const [editTerms, setEditTerms] = useState('');
  const [editPaymentInfo, setEditPaymentInfo] = useState('');
  const [editCancelled, setEditCancelled] = useState(false);
  const [editPublicUpdate, setEditPublicUpdate] = useState('');
  const [editInternalNotes, setEditInternalNotes] = useState('');
  const [sendEmailOnSave, setSendEmailOnSave] = useState(true);
  const [quickMessage, setQuickMessage] = useState('');
  const [quickMessageInternal, setQuickMessageInternal] = useState(false);
  const [sendingMsg, setSendingMsg] = useState(false);
  const [activatingProject, setActivatingProject] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel('juplex-quotes-manager')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'quote_requests' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const incoming = payload.new as QuoteRequest;
            setQuotes((prev) =>
              prev.some((q) => q.id === incoming.id) ? prev : [incoming, ...prev]
            );
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as QuoteRequest;
            setQuotes((prev) =>
              prev.map((q) => (q.id === updated.id ? updated : q))
            );
            setSelected((curr) => (curr?.id === updated.id ? updated : curr));
          } else if (payload.eventType === 'DELETE') {
            const removed = payload.old as { id: string };
            setQuotes((prev) => prev.filter((q) => q.id !== removed.id));
            setSelected((curr) => (curr?.id === removed.id ? null : curr));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const distinctServices = useMemo(() => {
    return Array.from(
      new Set(quotes.map((q) => q.service_name).filter(Boolean) as string[])
    ).sort();
  }, [quotes]);

  const filtered = useMemo(() => {
    return quotes.filter((item) => {
      const effectiveStatus = item.tracking_status || 'submitted';
      const matchesStatus =
        statusFilter === 'all' || effectiveStatus === statusFilter;
      const matchesService =
        serviceFilter === 'all' || item.service_name === serviceFilter;
      const q = search.trim().toLowerCase();
      const matchesQuery =
        !q ||
        item.reference_number.toLowerCase().includes(q) ||
        item.full_name.toLowerCase().includes(q) ||
        (item.company_name || '').toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        (item.service_name || '').toLowerCase().includes(q);
      return matchesStatus && matchesService && matchesQuery;
    });
  }, [quotes, search, statusFilter, serviceFilter]);

  const loadQuoteDetails = async (quoteId: string) => {
    setDetailLoading(true);
    try {
      const supabase = createClient();
      const [
        { data: ansData },
        { data: histData },
        { data: docData },
        { data: msgData },
        { data: projData },
      ] = await Promise.all([
        supabase
          .from('quote_request_answers')
          .select('*')
          .eq('quote_request_id', quoteId)
          .order('created_at', { ascending: true }),
        supabase
          .from('quote_status_history')
          .select('*')
          .eq('quote_request_id', quoteId)
          .order('created_at', { ascending: true }),
        supabase
          .from('quotation_documents')
          .select('*')
          .eq('quote_request_id', quoteId)
          .order('created_at', { ascending: false }),
        supabase
          .from('customer_messages')
          .select('*')
          .eq('quote_request_id', quoteId)
          .order('created_at', { ascending: true }),
        supabase
          .from('client_projects')
          .select('*')
          .eq('quote_request_id', quoteId)
          .maybeSingle(),
      ]);

      setAnswers((ansData || []) as QuoteRequestAnswer[]);
      setHistory((histData || []) as QuoteStatusHistoryEntry[]);
      setDocuments((docData || []) as QuotationDocument[]);
      setMessages((msgData || []) as CustomerMessage[]);
      setLinkedProject((projData as ClientProject | null) || null);
    } finally {
      setDetailLoading(false);
    }
  };

  const openQuote = (quote: QuoteRequest) => {
    setSelected(quote);
    setEditStatus(quote.tracking_status || 'submitted');
    setEditAmount(
      quote.quoted_amount !== null && quote.quoted_amount !== undefined
        ? String(quote.quoted_amount)
        : ''
    );
    setEditValidUntil(quote.valid_until || '');
    setEditTerms(quote.terms_and_conditions || '');
    setEditPaymentInfo(quote.payment_instructions || '');
    setEditCancelled(Boolean(quote.is_cancelled));
    setEditPublicUpdate(quote.customer_visible_update || '');
    setEditInternalNotes(quote.internal_notes || '');
    setQuickMessage('');
    setQuickMessageInternal(false);
    setSendEmailOnSave(true);
    void loadQuoteDetails(quote.id);
  };

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const parsedAmount =
        editAmount.trim() === '' ? null : Number(editAmount.trim());
      if (
        parsedAmount !== null &&
        (Number.isNaN(parsedAmount) || parsedAmount < 0)
      ) {
        throw new Error('Please enter a valid non-negative NGN amount.');
      }

      if (editStatus === 'quotation_sent' && parsedAmount === null) {
        throw new Error(
          'Enter an official NGN quotation amount before setting status to Quotation Sent.'
        );
      }

      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const updatePayload: Record<string, unknown> = {
        tracking_status: editStatus,
        quoted_amount: parsedAmount,
        valid_until: editValidUntil || null,
        terms_and_conditions: editTerms.trim() || null,
        payment_instructions: editPaymentInfo.trim() || null,
        is_cancelled: editCancelled,
        customer_visible_update: editPublicUpdate.trim() || null,
        internal_notes: editInternalNotes.trim() || null,
      };

      if (editStatus === 'quotation_sent' && !selected.approved_at) {
        updatePayload.approved_at = new Date().toISOString();
        updatePayload.approved_by = user?.id ?? null;
      }

      const { data, error } = await supabase
        .from('quote_requests')
        .update(updatePayload)
        .eq('id', selected.id)
        .select('*')
        .single();

      if (error) throw error;
      const updated = data as QuoteRequest;

      // Record audit timeline entry if status or customer-visible message changed
      const statusChanged = editStatus !== (selected.tracking_status || 'submitted');
      const messageChanged =
        (editPublicUpdate.trim() || '') !==
        (selected.customer_visible_update || '');

      if (statusChanged || messageChanged) {
        await supabase.from('quote_status_history').insert({
          quote_request_id: selected.id,
          status: editStatus,
          public_message:
            editPublicUpdate.trim() ||
            `Status updated to ${TRACKING_STATUS_LABELS[editStatus]}.`,
          internal_note: editInternalNotes.trim() || null,
          actor_type: 'admin',
          actor_id: user?.id ?? null,
        });
      }

      await supabase.from('admin_activity_logs').insert({
        actor_id: user?.id ?? null,
        actor_email: user?.email ?? null,
        action: 'update_quote',
        entity_type: 'quote_request',
        entity_id: selected.id,
        summary: `Updated ${updated.reference_number} → ${TRACKING_STATUS_LABELS[editStatus]}${parsedAmount !== null ? ` (${formatNGN(parsedAmount)})` : ''}`,
      });

      // Dispatch transactional Resend email when meaningful customer-facing status changes
      let emailNotice = '';
      if (sendEmailOnSave && (statusChanged || editStatus === 'quotation_sent')) {
        const notifyRes = await fetch('/api/admin/quotes/notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            quoteRequestId: selected.id,
            status: editStatus,
            updateMessage: editPublicUpdate.trim() || null,
            sendEmail: true,
          }),
        });
        const notifyJson = await notifyRes.json().catch(() => ({}));
        if (notifyJson?.email?.sent) {
          emailNotice = ' Customer email dispatched via Resend.';
        } else if (notifyJson?.email && !notifyJson.email.configured) {
          emailNotice = ' Email queued in outbox (configure RESEND_API_KEY to deliver).';
        }
      }

      setQuotes((prev) =>
        prev.map((q) => (q.id === updated.id ? updated : q))
      );
      setSelected(updated);
      await loadQuoteDetails(selected.id);
      toast.success(`Saved quotation ${updated.reference_number}.${emailNotice}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to save quotation.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSendQuickMessage = async () => {
    if (!selected || !quickMessage.trim()) return;
    setSendingMsg(true);
    try {
      const res = await fetch('/api/admin/quotes/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quoteRequestId: selected.id,
          postCustomerMessage: quickMessage.trim(),
          isInternalMessage: quickMessageInternal,
          sendEmail: false,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not post message.');
      setQuickMessage('');
      await loadQuoteDetails(selected.id);
      toast.success(
        quickMessageInternal
          ? 'Saved private internal note.'
          : 'Posted message visible on customer tracking portal.'
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Message failed.');
    } finally {
      setSendingMsg(false);
    }
  };

  const handleActivateProject = async () => {
    if (!selected) return;
    setActivatingProject(true);
    try {
      const res = await fetch('/api/admin/projects/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quoteRequestId: selected.id,
          seedDefaultMilestones: true,
          sendEmail: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not activate project.');
      setLinkedProject(json.project as ClientProject);
      toast.success(
        `Project ${json.project.project_reference} activated with starter milestones!`
      );
      router.push(`/admin/projects?project=${json.project.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Activation failed.');
    } finally {
      setActivatingProject(false);
    }
  };

  const handleUploadOfficialPdf = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !selected) return;
    setUploadingPdf(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('quoteRequestId', selected.id);
      const res = await fetch('/api/admin/quotation-documents', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'PDF upload failed.');
      setDocuments((prev) => [data.document as QuotationDocument, ...prev]);
      toast.success(`Uploaded official document "${file.name}".`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingPdf(false);
      e.target.value = '';
    }
  };

  const handleDownloadDocument = async (path: string, bucket: string) => {
    try {
      const res = await fetch(
        `/api/admin/quotation-documents?path=${encodeURIComponent(path)}&bucket=${encodeURIComponent(bucket)}`
      );
      const data = await res.json();
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'Could not sign download link.');
      }
      window.open(data.url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Unable to open document.'
      );
    }
  };

  const handleDelete = async (quote: QuoteRequest) => {
    if (userRole !== 'admin') {
      toast.error('Only administrators can delete quote requests.');
      return;
    }
    if (
      !window.confirm(
        `Permanently delete quotation request ${quote.reference_number}?`
      )
    ) {
      return;
    }

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('quote_requests')
        .delete()
        .eq('id', quote.id);
      if (error) throw error;
      setQuotes((prev) => prev.filter((q) => q.id !== quote.id));
      if (selected?.id === quote.id) setSelected(null);
      toast.success(`Deleted ${quote.reference_number}.`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to delete quote request.'
      );
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-navy-900">
          Quotation Requests &amp; Tracking Management
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Review dynamic customer specifications, approve official NGN
          quotations, upload official PDFs, publish customer-visible progress
          updates, and inspect client decisions.
        </p>
      </div>

      {/* Filters */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search JX-QT reference, customer name, company, or email..."
              className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-10 text-sm focus:border-royal-600 focus:outline-none"
            />
          </div>
          <select
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="all">All Services</option>
            {distinctServices.map((svc) => (
              <option key={svc} value={svc}>
                {svc}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['all', ...TRACKING_STATUS_LIST] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === status
                  ? 'bg-royal-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {status === 'all' ? 'All' : TRACKING_STATUS_LABELS[status]}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Reference</th>
                <th className="px-5 py-3.5">Client</th>
                <th className="px-5 py-3.5">Service</th>
                <th className="px-5 py-3.5">Official Quote</th>
                <th className="px-5 py-3.5">Stage</th>
                <th className="px-5 py-3.5">Submitted</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-10 text-center text-sm text-slate-500"
                  >
                    No quotation requests match your current filters.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const stage = item.tracking_status || 'submitted';
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4 font-mono text-xs font-bold text-royal-700">
                        {item.reference_number}
                      </td>
                      <td className="px-5 py-4">
                        <div className="font-semibold text-navy-900">
                          {item.full_name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {item.company_name || item.email}
                        </div>
                      </td>
                      <td className="max-w-xs truncate px-5 py-4 text-slate-700">
                        {item.service_name || 'Custom Service'}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 font-mono text-xs font-semibold text-navy-900">
                        {formatNGN(item.quoted_amount)}
                      </td>
                      <td className="px-5 py-4">
                        <Badge variant={trackingBadgeVariant(stage)}>
                          {TRACKING_STATUS_LABELS[stage]}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-500">
                        {formatDateTime(item.created_at)}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => openQuote(item)}
                          >
                            Manage
                          </Button>
                          {userRole === 'admin' && (
                            <button
                              type="button"
                              onClick={() => handleDelete(item)}
                              aria-label={`Delete ${item.reference_number}`}
                              className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Comprehensive Quote Management Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/65 p-4 backdrop-blur-xs">
          <div className="max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-royal-600">
                    {selected.reference_number}
                  </span>
                  <Badge
                    variant={trackingBadgeVariant(
                      selected.tracking_status || 'submitted'
                    )}
                  >
                    {
                      TRACKING_STATUS_LABELS[
                        selected.tracking_status || 'submitted'
                      ]
                    }
                  </Badge>
                </div>
                <h2 className="mt-1 font-display text-xl font-bold text-navy-900">
                  {selected.service_name || 'Quotation Request'}
                </h2>
                <p className="text-xs text-slate-500">
                  Submitted {formatDateTime(selected.created_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 grid gap-6 lg:grid-cols-12">
              {/* Left: Client Info, Dynamic Answers, Documents, Timeline */}
              <div className="space-y-5 lg:col-span-6">
                <div className="rounded-xl bg-slate-50 p-4 text-xs space-y-1.5">
                  <div className="text-sm font-bold text-navy-900">
                    {selected.full_name}
                  </div>
                  {selected.company_name && (
                    <div className="flex items-center gap-1.5 text-slate-600">
                      <Building2 className="h-3.5 w-3.5" />
                      {selected.company_name}
                    </div>
                  )}
                  <a
                    href={`mailto:${selected.email}`}
                    className="flex items-center gap-1.5 font-medium text-royal-600 hover:underline"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    {selected.email}
                  </a>
                  <a
                    href={`tel:${selected.phone.replace(/\s+/g, '')}`}
                    className="flex items-center gap-1.5 font-medium text-navy-900 hover:underline"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    {selected.phone} ({selected.preferred_contact_method})
                  </a>
                  {selected.estimated_budget && (
                    <div className="text-slate-600">
                      <strong>Client Budget:</strong> {selected.estimated_budget}
                    </div>
                  )}
                  {selected.preferred_completion_date && (
                    <div className="flex items-center gap-1.5 text-slate-600">
                      <Calendar className="h-3.5 w-3.5" />
                      Target: {formatDate(selected.preferred_completion_date)}
                    </div>
                  )}
                  {selected.estimated_price_min !== null &&
                    selected.estimated_price_max !== null && (
                      <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">
                        <strong>Automated Wizard Estimate:</strong>{' '}
                        {formatNGN(selected.estimated_price_min)} –{' '}
                        {formatNGN(selected.estimated_price_max)}
                      </div>
                    )}
                </div>

                {selected.customer_decision && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 font-bold">
                        <CheckCircle2 className="h-4 w-4" />
                        Client Decision: {selected.customer_decision.toUpperCase()}
                      </div>
                      {linkedProject ? (
                        <Link
                          href={`/admin/projects?project=${linkedProject.id}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-navy-900 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-navy-800"
                        >
                          <FolderKanban className="h-3 w-3 text-gold-400" />
                          Open {linkedProject.project_reference}
                        </Link>
                      ) : selected.customer_decision === 'accepted' ? (
                        <button
                          type="button"
                          disabled={activatingProject}
                          onClick={handleActivateProject}
                          className="inline-flex items-center gap-1 rounded-lg bg-royal-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-royal-700 disabled:opacity-60 cursor-pointer"
                        >
                          {activatingProject ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Rocket className="h-3 w-3" />
                          )}
                          Activate Project
                        </button>
                      ) : null}
                    </div>
                    <div className="mt-0.5 text-emerald-700">
                      Recorded {formatDateTime(selected.customer_decision_at)}
                    </div>
                    {selected.customer_decision_note && (
                      <p className="mt-1.5 italic">
                        &ldquo;{selected.customer_decision_note}&rdquo;
                      </p>
                    )}
                  </div>
                )}

                {!selected.customer_decision &&
                  (selected.tracking_status === 'accepted' || linkedProject) && (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-royal-200 bg-royal-50/70 p-3.5 text-xs">
                      <span className="font-semibold text-navy-900">
                        {linkedProject
                          ? `Linked Project: ${linkedProject.project_reference}`
                          : 'Quotation accepted — ready for project execution.'}
                      </span>
                      {linkedProject ? (
                        <Link
                          href={`/admin/projects?project=${linkedProject.id}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-navy-900 px-2.5 py-1 text-[11px] font-bold text-white"
                        >
                          <FolderKanban className="h-3 w-3 text-gold-400" />
                          Manage Project
                        </Link>
                      ) : (
                        <button
                          type="button"
                          disabled={activatingProject}
                          onClick={handleActivateProject}
                          className="inline-flex items-center gap-1 rounded-lg bg-royal-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-royal-700 cursor-pointer"
                        >
                          {activatingProject ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Rocket className="h-3 w-3" />
                          )}
                          Activate Project
                        </button>
                      )}
                    </div>
                  )}

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Project Description
                  </h3>
                  <div className="mt-1.5 whitespace-pre-wrap rounded-xl border border-slate-200 bg-white p-3.5 text-xs leading-relaxed text-slate-800">
                    {selected.project_description}
                  </div>
                </div>

                {/* Dynamic Wizard Answers */}
                {detailLoading ? (
                  <div className="py-4 text-center text-xs text-slate-400">
                    <Loader2 className="mx-auto h-4 w-4 animate-spin" />
                  </div>
                ) : (
                  answers.length > 0 && (
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Service-Specific Answers
                      </h3>
                      <dl className="mt-1.5 divide-y divide-slate-100 rounded-xl border border-slate-200 p-3 text-xs">
                        {answers.map((a, idx) => (
                          <div
                            key={`${a.field_key}-${idx}`}
                            className="flex justify-between gap-3 py-1.5"
                          >
                            <dt className="text-slate-500">{a.question_label}</dt>
                            <dd className="text-right font-semibold text-navy-900">
                              {Array.isArray(a.answer_value)
                                ? a.answer_value.join(', ')
                                : typeof a.answer_value === 'object' &&
                                    a.answer_value !== null
                                  ? String(
                                      (a.answer_value as { name?: string })
                                        .name || 'Attached file'
                                    )
                                  : String(a.answer_value)}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  )
                )}

                {/* Documents & Attachments */}
                <div className="rounded-xl border border-slate-200 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Documents &amp; Official PDFs
                    </h3>
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-royal-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-royal-700">
                      {uploadingPdf ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Upload className="h-3 w-3" />
                      )}
                      Upload Official PDF
                      <input
                        type="file"
                        accept="application/pdf,image/png,image/jpeg,image/webp"
                        onChange={handleUploadOfficialPdf}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  <div className="mt-3 space-y-2">
                    {selected.attachment_path &&
                      !documents.some(
                        (d) => d.storage_path === selected.attachment_path
                      ) && (
                        <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs">
                          <span className="truncate font-medium text-slate-700">
                            <FileText className="mr-1.5 inline h-3.5 w-3.5 text-royal-600" />
                            {selected.attachment_name || 'Customer attachment'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleDownloadDocument(
                                selected.attachment_path!,
                                'quote-attachments'
                              )
                            }
                            className="inline-flex items-center gap-1 font-semibold text-royal-600 hover:underline cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Open
                          </button>
                        </div>
                      )}

                    {documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-navy-900">
                            {doc.file_name}
                          </div>
                          <div className="text-[10px] uppercase text-slate-400">
                            {doc.document_type.replace('_', ' ')}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleDownloadDocument(
                              doc.storage_path,
                              doc.storage_bucket
                            )
                          }
                          className="inline-flex items-center gap-1 font-semibold text-royal-600 hover:underline cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Open
                        </button>
                      </div>
                    ))}

                    {!selected.attachment_path && documents.length === 0 && (
                      <p className="text-xs text-slate-400">
                        No uploaded files yet. Verified customers can still
                        download the auto-formatted Official Quotation PDF once
                        an amount is approved.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Right: Approval Controls, Customer Update, Private Notes, Audit History */}
              <div className="space-y-4 lg:col-span-6">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Tracking Stage
                    </label>
                    <select
                      value={editStatus}
                      onChange={(e) =>
                        setEditStatus(e.target.value as TrackingStatus)
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      {TRACKING_STATUS_LIST.map((st) => (
                        <option key={st} value={st}>
                          {TRACKING_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Official Quotation Amount (NGN)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={editAmount}
                      onChange={(e) => setEditAmount(e.target.value)}
                      placeholder="e.g. 250000"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Quotation Validity Date
                    </label>
                    <input
                      type="date"
                      value={editValidUntil}
                      onChange={(e) => setEditValidUntil(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="flex items-end">
                    <label className="flex w-full items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editCancelled}
                        onChange={(e) => setEditCancelled(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-red-600"
                      />
                      <Ban className="h-3.5 w-3.5 text-red-500" />
                      Mark Quotation Cancelled
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Terms &amp; Conditions (Shown on Official Quotation Tab)
                  </label>
                  <textarea
                    rows={2}
                    value={editTerms}
                    onChange={(e) => setEditTerms(e.target.value)}
                    placeholder="e.g. 60% mobilization deposit upon acceptance; 40% balance upon final delivery..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Payment Instructions (Optional, visible to verified customer)
                  </label>
                  <textarea
                    rows={2}
                    value={editPaymentInfo}
                    onChange={(e) => setEditPaymentInfo(e.target.value)}
                    placeholder="Bank name, account details, or invoice settlement instructions..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-royal-700">
                    Customer-Visible Update Message (Shown on /track-quotation)
                  </label>
                  <textarea
                    rows={3}
                    value={editPublicUpdate}
                    onChange={(e) => setEditPublicUpdate(e.target.value)}
                    placeholder="e.g. Your official NGN quotation is ready for review. Includes DTF transfer, garments, and Abuja delivery."
                    className="mt-1 w-full rounded-lg border border-royal-200 bg-royal-50/30 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Private Internal Admin Notes (NEVER shown to customers)
                  </label>
                  <textarea
                    rows={2}
                    value={editInternalNotes}
                    onChange={(e) => setEditInternalNotes(e.target.value)}
                    placeholder="Cost breakdown, vendor quotes, internal margins..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <label className="flex items-center gap-2 rounded-lg border border-royal-100 bg-royal-50/50 px-3 py-2 text-xs font-medium text-navy-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sendEmailOnSave}
                    onChange={(e) => setSendEmailOnSave(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-royal-600"
                  />
                  Queue &amp; send Resend email notification when stage changes
                </label>

                {/* Two-way Customer Messages */}
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <div className="flex items-center justify-between">
                    <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                      <MessageSquare className="h-3.5 w-3.5 text-royal-600" />
                      Customer Messages ({messages.length})
                    </h3>
                  </div>
                  {messages.length > 0 && (
                    <div className="mt-2.5 max-h-36 space-y-2 overflow-y-auto pr-1">
                      {messages.map((m) => (
                        <div
                          key={m.id}
                          className={`rounded-lg border p-2 text-xs ${
                            m.is_internal
                              ? 'border-amber-200 bg-amber-50/70'
                              : m.sender_type === 'customer'
                                ? 'border-royal-100 bg-royal-50/40'
                                : 'border-slate-200 bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[10px] text-slate-500">
                            <span className="font-bold text-navy-900">
                              {m.sender_name}{' '}
                              {m.is_internal ? '(Internal Only)' : `(${m.sender_type})`}
                            </span>
                            <span>{formatDateTime(m.created_at)}</span>
                          </div>
                          <p className="mt-1 whitespace-pre-wrap text-slate-700">
                            {m.body}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="mt-2.5 flex gap-2">
                    <input
                      type="text"
                      value={quickMessage}
                      onChange={(e) => setQuickMessage(e.target.value)}
                      placeholder="Reply to customer or add internal note..."
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-royal-600 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={sendingMsg || !quickMessage.trim()}
                      onClick={handleSendQuickMessage}
                      className="inline-flex items-center gap-1 rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-50 cursor-pointer"
                    >
                      {sendingMsg ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                      Post
                    </button>
                  </div>
                  <label className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-slate-500 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={quickMessageInternal}
                      onChange={(e) => setQuickMessageInternal(e.target.checked)}
                      className="h-3.5 w-3.5 rounded"
                    />
                    Keep this message private (internal staff note)
                  </label>
                </div>

                {/* Audit Timeline */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Audit History &amp; Messages ({history.length})
                  </h3>
                  <div className="mt-3 max-h-52 space-y-2.5 overflow-y-auto pr-1">
                    {history.map((h) => (
                      <div
                        key={h.id}
                        className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-navy-900">
                            {TRACKING_STATUS_LABELS[h.status]} ({h.actor_type})
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                            <Clock className="h-3 w-3" />
                            {formatDateTime(h.created_at)}
                          </span>
                        </div>
                        {h.public_message && (
                          <p className="mt-1 text-slate-700">
                            {h.public_message}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3 border-t border-slate-100 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelected(null)}
              >
                Close
              </Button>
              <Button
                type="button"
                variant="primary"
                disabled={saving}
                onClick={handleSave}
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save &amp; Publish Update
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
