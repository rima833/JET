'use client';

import { useState, useMemo } from 'react';
import { toast } from 'sonner';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileCode2,
  Loader2,
  Mail,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatDateTime } from '@/lib/utils';
import type {
  EmailDeliveryStatus,
  EmailNotificationRecord,
  EmailTemplateRecord,
  UserRole,
} from '@/types/database';

function statusBadgeVariant(status: EmailDeliveryStatus) {
  switch (status) {
    case 'delivered':
      return 'green';
    case 'sent':
      return 'royal';
    case 'pending':
    case 'processing':
      return 'gold';
    case 'failed':
    case 'bounced':
      return 'red';
    case 'skipped':
      return 'slate';
  }
}

export function EmailAutomationManager({
  initialLogs,
  initialTemplates,
  resendStatus,
  userRole,
}: {
  initialLogs: EmailNotificationRecord[];
  initialTemplates: EmailTemplateRecord[];
  resendStatus: {
    configured: boolean;
    webhookConfigured: boolean;
    fromEmail: string;
    replyTo: string;
    webhookUrl: string;
  };
  userRole: UserRole;
}) {
  const [tab, setTab] = useState<'logs' | 'templates'>('logs');
  const [logs, setLogs] = useState<EmailNotificationRecord[]>(initialLogs);
  const [templates, setTemplates] =
    useState<EmailTemplateRecord[]>(initialTemplates);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [bulkRetrying, setBulkRetrying] = useState(false);

  const metrics = useMemo(() => {
    return {
      total: logs.length,
      delivered: logs.filter((l) => l.status === 'delivered').length,
      sent: logs.filter((l) => l.status === 'sent').length,
      failed: logs.filter((l) => l.status === 'failed' || l.status === 'bounced')
        .length,
      pending: logs.filter(
        (l) => l.status === 'pending' || l.status === 'processing'
      ).length,
    };
  }, [logs]);

  const filteredLogs = useMemo(() => {
    return logs.filter((l) => {
      if (statusFilter !== 'all' && l.status !== statusFilter) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        l.recipient_email.toLowerCase().includes(q) ||
        l.template_key.toLowerCase().includes(q) ||
        (l.subject || '').toLowerCase().includes(q) ||
        (l.resend_email_id || '').toLowerCase().includes(q) ||
        (l.last_error || '').toLowerCase().includes(q)
      );
    });
  }, [logs, statusFilter, search]);

  const refreshLogs = async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from('email_notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(150);
    if (data) setLogs(data as EmailNotificationRecord[]);
  };

  const handleRetryOne = async (id: string) => {
    setRetryingId(id);
    try {
      const res = await fetch('/api/admin/emails/retry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notificationId: id }),
      });
      const json = await res.json();
      await refreshLogs();
      if (json.success) {
        toast.success('Email resent via Resend!');
      } else {
        toast.error(json?.result?.error || json?.error || 'Retry failed.');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Retry failed.');
    } finally {
      setRetryingId(null);
    }
  };

  const handleBulkRetry = async () => {
    setBulkRetrying(true);
    try {
      const res = await fetch('/api/admin/emails/retry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ retryAllFailed: true }),
      });
      const json = await res.json();
      await refreshLogs();
      if (!res.ok) throw new Error(json.error || 'Bulk retry failed.');
      toast.info(
        `Processed ${json.retried} queued emails (${json.sentCount} sent, ${json.failedCount} failed).`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Bulk retry failed.');
    } finally {
      setBulkRetrying(false);
    }
  };

  const handleToggleTemplate = async (tpl: EmailTemplateRecord) => {
    if (userRole !== 'admin') {
      toast.error('Only administrators can toggle email templates.');
      return;
    }
    if (tpl.is_essential) {
      toast.info('Essential security & transactional templates cannot be disabled.');
      return;
    }
    const supabase = createClient();
    const { data, error } = await supabase
      .from('email_templates')
      .update({ is_enabled: !tpl.is_enabled })
      .eq('id', tpl.id)
      .select('*')
      .single();
    if (error) {
      toast.error(error.message);
      return;
    }
    setTemplates((prev) =>
      prev.map((t) => (t.id === tpl.id ? (data as EmailTemplateRecord) : t))
    );
    toast.success(
      `${tpl.name} ${!tpl.is_enabled ? 'enabled' : 'disabled'}.`
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-navy-900">
            Resend Email Automation &amp; Delivery Logs
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Monitor transactional outbox delivery, verify Resend webhook status,
            retry failed sends, and manage automated lifecycle templates.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={refreshLogs}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          {metrics.failed + metrics.pending > 0 && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={bulkRetrying}
              onClick={handleBulkRetry}
            >
              {bulkRetrying ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              Retry Failed / Pending
            </Button>
          )}
        </div>
      </div>

      {/* Configuration Health Banner */}
      <div
        className={`rounded-2xl border p-5 ${
          resendStatus.configured && resendStatus.webhookConfigured
            ? 'border-emerald-200 bg-emerald-50/70'
            : 'border-amber-200 bg-amber-50/70'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-bold text-navy-900">
              {resendStatus.configured ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <AlertCircle className="h-4 w-4 text-amber-600" />
              )}
              Resend Provider Status:{' '}
              {resendStatus.configured
                ? 'API Key Connected'
                : 'RESEND_API_KEY Not Configured Yet'}
            </div>
            <p className="text-xs text-slate-700">
              Sender: <code className="font-mono">{resendStatus.fromEmail}</code>{' '}
              · Reply-To:{' '}
              <code className="font-mono">{resendStatus.replyTo}</code>
            </p>
            <p className="text-xs text-slate-600">
              Signed Webhook Endpoint:{' '}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px]">
                {resendStatus.webhookUrl}
              </code>{' '}
              (
              {resendStatus.webhookConfigured
                ? 'Svix signature secret active'
                : 'set RESEND_WEBHOOK_SECRET to verify delivery/bounce callbacks'}
              )
            </p>
          </div>
          <Badge variant={resendStatus.configured ? 'green' : 'gold'}>
            {resendStatus.configured ? 'Live Sending' : 'Outbox Queuing Mode'}
          </Badge>
        </div>
      </div>

      {/* Delivery KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">
            Total Outbox Events
          </div>
          <div className="mt-1 font-display text-2xl font-extrabold text-navy-900">
            {metrics.total}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-royal-600">
            Accepted by Resend (Sent)
          </div>
          <div className="mt-1 font-display text-2xl font-extrabold text-royal-700">
            {metrics.sent}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-emerald-700">
            Webhook Confirmed Delivered
          </div>
          <div className="mt-1 font-display text-2xl font-extrabold text-emerald-700">
            {metrics.delivered}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-red-600">
            Failed / Bounced
          </div>
          <div className="mt-1 font-display text-2xl font-extrabold text-red-600">
            {metrics.failed}
          </div>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab('logs')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
            tab === 'logs'
              ? 'bg-navy-900 text-white'
              : 'border border-slate-200 bg-white text-slate-700'
          }`}
        >
          <Mail className="h-3.5 w-3.5" />
          Delivery Outbox Logs ({logs.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('templates')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
            tab === 'templates'
              ? 'bg-navy-900 text-white'
              : 'border border-slate-200 bg-white text-slate-700'
          }`}
        >
          <FileCode2 className="h-3.5 w-3.5" />
          Email Templates ({templates.length})
        </button>
      </div>

      {tab === 'logs' ? (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search recipient, template key, subject, Resend ID, or error..."
                className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-10 text-sm focus:border-royal-600 focus:outline-none"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="all">All Statuses</option>
              <option value="delivered">Delivered</option>
              <option value="sent">Sent</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
              <option value="bounced">Bounced</option>
              <option value="skipped">Skipped</option>
            </select>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Recipient &amp; Subject</th>
                    <th className="px-4 py-3">Template</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Attempts / Resend ID</th>
                    <th className="px-4 py-3">Timestamps</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLogs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-10 text-center text-slate-500"
                      >
                        No email delivery logs match your filter.
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/70">
                        <td className="max-w-xs px-4 py-3">
                          <div className="font-semibold text-navy-900">
                            {log.recipient_email}
                          </div>
                          <div className="truncate text-slate-500">
                            {log.subject || log.event_type}
                          </div>
                          {log.last_error && (
                            <div className="mt-1 flex items-center gap-1 text-[11px] text-red-600">
                              <XCircle className="h-3 w-3 shrink-0" />
                              <span className="truncate">{log.last_error}</span>
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                          {log.template_key}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={statusBadgeVariant(log.status)}>
                            {log.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          <div>
                            {log.attempt_count}/{log.max_attempts} attempts
                          </div>
                          {log.resend_email_id && (
                            <div className="font-mono text-[10px] text-slate-400">
                              {log.resend_email_id}
                            </div>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-[11px] text-slate-500">
                          <div className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {formatDateTime(log.created_at)}
                          </div>
                          {log.delivered_at && (
                            <div className="text-emerald-700">
                              Delivered {formatDateTime(log.delivered_at)}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={retryingId === log.id}
                            onClick={() => handleRetryOne(log.id)}
                          >
                            {retryingId === log.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <RefreshCw className="h-3.5 w-3.5" />
                            )}
                            Resend
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold text-royal-700">
                    {tpl.template_key}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Badge variant="slate">{tpl.category}</Badge>
                    {tpl.is_essential ? (
                      <Badge variant="royal">
                        <ShieldCheck className="mr-1 h-3 w-3" />
                        Essential
                      </Badge>
                    ) : (
                      <Badge variant={tpl.is_enabled ? 'green' : 'gold'}>
                        {tpl.is_enabled ? 'Enabled' : 'Disabled'}
                      </Badge>
                    )}
                  </div>
                </div>
                <h3 className="mt-2 font-display text-sm font-bold text-navy-900">
                  {tpl.name}
                </h3>
                {tpl.description && (
                  <p className="mt-1 text-xs text-slate-600">
                    {tpl.description}
                  </p>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                <span className="text-slate-400">
                  {tpl.is_essential
                    ? 'Always active for security & core transactions'
                    : 'Respects customer notification preferences'}
                </span>
                {!tpl.is_essential && userRole === 'admin' && (
                  <button
                    type="button"
                    onClick={() => handleToggleTemplate(tpl)}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-navy-900 hover:bg-slate-50 cursor-pointer"
                  >
                    {tpl.is_enabled ? 'Disable' : 'Enable'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
