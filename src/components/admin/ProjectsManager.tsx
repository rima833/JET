'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FolderKanban,
  Loader2,
  Mail,
  MessageSquare,
  Plus,
  Rocket,
  Save,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatDate, formatDateTime } from '@/lib/utils';
import {
  CLIENT_PROJECT_STATUS_LABELS,
  MILESTONE_STATUS_LABELS,
  type ClientProject,
  type ClientProjectStatus,
  type CustomerMessage,
  type CustomerRecord,
  type MilestoneStatus,
  type ProjectMilestone,
  type QuoteRequest,
} from '@/types/database';

function projectBadgeVariant(status: ClientProjectStatus) {
  switch (status) {
    case 'confirmed':
      return 'royal';
    case 'in_progress':
      return 'royal';
    case 'awaiting_client':
    case 'on_hold':
      return 'gold';
    case 'delayed':
    case 'cancelled':
      return 'red';
    case 'completed':
      return 'green';
  }
}

function milestoneBadgeVariant(status: MilestoneStatus) {
  switch (status) {
    case 'completed':
      return 'green';
    case 'in_progress':
      return 'royal';
    case 'delayed':
      return 'red';
    case 'on_hold':
      return 'gold';
    default:
      return 'slate';
  }
}

export function ProjectsManager({
  initialProjects,
  customers,
  eligibleQuotes,
  initialSelectedProjectId,
}: {
  initialProjects: ClientProject[];
  customers: CustomerRecord[];
  eligibleQuotes: QuoteRequest[];
  initialSelectedProjectId: string | null;
}) {
  const [projects, setProjects] = useState<ClientProject[]>(initialProjects);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [selectedId, setSelectedId] = useState<string | null>(
    initialSelectedProjectId || initialProjects[0]?.id || null
  );
  const selected = useMemo(
    () => projects.find((p) => p.id === selectedId) || null,
    [projects, selectedId]
  );

  const customerMap = useMemo(() => {
    const map = new Map<string, CustomerRecord>();
    customers.forEach((c) => map.set(c.id, c));
    return map;
  }, [customers]);

  const [milestones, setMilestones] = useState<ProjectMilestone[]>([]);
  const [messages, setMessages] = useState<CustomerMessage[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Project edit state
  const [editTitle, setEditTitle] = useState('');
  const [editStatus, setEditStatus] = useState<ClientProjectStatus>('confirmed');
  const [editStartDate, setEditStartDate] = useState('');
  const [editTargetDate, setEditTargetDate] = useState('');
  const [editSummary, setEditSummary] = useState('');
  const [editInternalNotes, setEditInternalNotes] = useState('');
  const [savingProject, setSavingProject] = useState(false);

  // New milestone form
  const [showAddMilestone, setShowAddMilestone] = useState(false);
  const [msTitle, setMsTitle] = useState('');
  const [msDescription, setMsDescription] = useState('');
  const [msWeight, setMsWeight] = useState('15');
  const [msTargetDate, setMsTargetDate] = useState('');
  const [msVisible, setMsVisible] = useState(true);
  const [savingMilestone, setSavingMilestone] = useState(false);

  // Message composer
  const [msgText, setMsgText] = useState('');
  const [msgInternal, setMsgInternal] = useState(false);
  const [sendingMsg, setSendingMsg] = useState(false);

  // Completion modal/controls
  const [completing, setCompleting] = useState(false);
  const [inviteExpiryDays, setInviteExpiryDays] = useState('14');
  const [resendingInvite, setResendingInvite] = useState(false);

  // Create new project modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createQuoteId, setCreateQuoteId] = useState('');
  const [createCustomerId, setCreateCustomerId] = useState('');
  const [createTitle, setCreateTitle] = useState('');
  const [createServiceName, setCreateServiceName] = useState('');
  const [createTargetDate, setCreateTargetDate] = useState('');
  const [seedDefaults, setSeedDefaults] = useState(true);
  const [creatingProject, setCreatingProject] = useState(false);

  const loadProjectDetail = useCallback(async (projectId: string) => {
    setLoadingDetail(true);
    try {
      const supabase = createClient();
      const [{ data: msData }, { data: msgData }] = await Promise.all([
        supabase
          .from('project_milestones')
          .select('*')
          .eq('project_id', projectId)
          .order('display_order', { ascending: true }),
        supabase
          .from('customer_messages')
          .select('*')
          .eq('project_id', projectId)
          .order('created_at', { ascending: true }),
      ]);
      setMilestones((msData || []) as ProjectMilestone[]);
      setMessages((msgData || []) as CustomerMessage[]);
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    if (!selected) return;
    setEditTitle(selected.title);
    setEditStatus(selected.status);
    setEditStartDate(selected.start_date || '');
    setEditTargetDate(selected.target_completion_date || '');
    setEditSummary(selected.customer_visible_summary || '');
    setEditInternalNotes(selected.internal_notes || '');
    void loadProjectDetail(selected.id);
  }, [selected, loadProjectDetail]);

  const weightedProgress = useMemo(() => {
    const visible = milestones.filter((m) => m.is_customer_visible);
    const total = visible.reduce((s, m) => s + Number(m.progress_weight || 0), 0);
    if (total <= 0) return 0;
    const done = visible.reduce(
      (s, m) => (m.status === 'completed' ? s + Number(m.progress_weight || 0) : s),
      0
    );
    return Math.round((done / total) * 100);
  }, [milestones]);

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      const cust = customerMap.get(p.customer_id);
      return (
        p.project_reference.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        p.service_name.toLowerCase().includes(q) ||
        (cust?.full_name || '').toLowerCase().includes(q) ||
        (cust?.email || '').toLowerCase().includes(q)
      );
    });
  }, [projects, search, statusFilter, customerMap]);

  const handleSaveProject = async (notifyEvent?: string) => {
    if (!selected) return;
    setSavingProject(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('client_projects')
        .update({
          title: editTitle.trim() || selected.title,
          status: editStatus,
          start_date: editStartDate || null,
          target_completion_date: editTargetDate || null,
          customer_visible_summary: editSummary.trim() || null,
          internal_notes: editInternalNotes.trim() || null,
        })
        .eq('id', selected.id)
        .select('*')
        .single();
      if (error) throw error;
      const updated = data as ClientProject;
      setProjects((prev) =>
        prev.map((p) => (p.id === updated.id ? updated : p))
      );

      let emailNote = '';
      const eventToSend =
        notifyEvent ||
        (editStatus !== selected.status
          ? editStatus === 'in_progress'
            ? 'project_started'
            : editStatus === 'delayed'
              ? 'project_delayed'
              : editStatus === 'awaiting_client'
                ? 'customer_action_required'
                : 'project_progress_updated'
          : undefined);

      if (eventToSend && editStatus !== 'completed') {
        const res = await fetch('/api/admin/projects/milestones/notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId: selected.id,
            eventType: eventToSend,
            updateMessage: editSummary.trim() || null,
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (json?.email?.sent) {
          emailNote = ' Customer notification sent via Resend.';
        } else if (json?.email && !json.email.configured) {
          emailNote = ' Email queued in outbox.';
        }
      }

      toast.success(`Saved project ${updated.project_reference}.${emailNote}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSavingProject(false);
    }
  };

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !msTitle.trim()) return;
    setSavingMilestone(true);
    try {
      const supabase = createClient();
      const nextOrder =
        milestones.length > 0
          ? Math.max(...milestones.map((m) => m.display_order)) + 1
          : 1;
      const { data, error } = await supabase
        .from('project_milestones')
        .insert({
          project_id: selected.id,
          title: msTitle.trim(),
          description: msDescription.trim() || null,
          status: 'pending',
          progress_weight: Math.max(0, Math.min(100, Number(msWeight) || 10)),
          target_date: msTargetDate || null,
          display_order: nextOrder,
          is_customer_visible: msVisible,
        })
        .select('*')
        .single();
      if (error) throw error;
      setMilestones((prev) => [...prev, data as ProjectMilestone]);
      setMsTitle('');
      setMsDescription('');
      setMsWeight('15');
      setMsTargetDate('');
      setShowAddMilestone(false);
      toast.success('Milestone added.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add milestone.');
    } finally {
      setSavingMilestone(false);
    }
  };

  const handleUpdateMilestone = async (
    ms: ProjectMilestone,
    patch: Partial<ProjectMilestone>,
    notifyCustomer = false
  ) => {
    if (!selected) return;
    try {
      const supabase = createClient();
      const updateObj: Record<string, unknown> = { ...patch };
      if (patch.status === 'completed' && !ms.completed_at) {
        updateObj.completed_at = new Date().toISOString();
      } else if (patch.status && patch.status !== 'completed') {
        updateObj.completed_at = null;
      }

      const { data, error } = await supabase
        .from('project_milestones')
        .update(updateObj)
        .eq('id', ms.id)
        .select('*')
        .single();
      if (error) throw error;
      const updated = data as ProjectMilestone;
      setMilestones((prev) =>
        prev.map((m) => (m.id === updated.id ? updated : m))
      );

      if (notifyCustomer && updated.is_customer_visible) {
        const ev =
          updated.status === 'completed'
            ? 'milestone_completed'
            : updated.status === 'delayed'
              ? 'project_delayed'
              : 'project_progress_updated';
        await fetch('/api/admin/projects/milestones/notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId: selected.id,
            eventType: ev,
            milestoneTitle: updated.title,
            updateMessage:
              updated.customer_update ||
              `Milestone "${updated.title}" is now ${MILESTONE_STATUS_LABELS[updated.status]}.`,
          }),
        });
        toast.success(`Updated "${updated.title}" & queued customer notification.`);
      } else {
        toast.success(`Updated "${updated.title}".`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Milestone update failed.');
    }
  };

  const handleDeleteMilestone = async (ms: ProjectMilestone) => {
    if (!window.confirm(`Delete milestone "${ms.title}"?`)) return;
    const supabase = createClient();
    const { error } = await supabase
      .from('project_milestones')
      .delete()
      .eq('id', ms.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setMilestones((prev) => prev.filter((m) => m.id !== ms.id));
    toast.success('Milestone removed.');
  };

  const handlePostMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !msgText.trim()) return;
    setSendingMsg(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const { data, error } = await supabase
        .from('customer_messages')
        .insert({
          customer_id: selected.customer_id,
          quote_request_id: selected.quote_request_id,
          project_id: selected.id,
          sender_type: 'admin',
          sender_name: 'JUPLEX Project Team',
          sender_id: user?.id ?? null,
          body: msgText.trim(),
          is_internal: msgInternal,
        })
        .select('*')
        .single();
      if (error) throw error;
      setMessages((prev) => [...prev, data as CustomerMessage]);
      setMsgText('');
      toast.success(
        msgInternal
          ? 'Saved private internal note.'
          : 'Published update to customer portal.'
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not post message.');
    } finally {
      setSendingMsg(false);
    }
  };

  const handleCompleteProject = async (forceResendInvite = false) => {
    if (!selected) return;
    if (
      !forceResendInvite &&
      !window.confirm(
        `Mark project ${selected.project_reference} as COMPLETED, complete the final milestone, and issue a single-use customer review invitation?`
      )
    ) {
      return;
    }

    if (forceResendInvite) setResendingInvite(true);
    else setCompleting(true);

    try {
      const res = await fetch('/api/admin/projects/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: selected.id,
          completionSummary: editSummary.trim() || null,
          expiryDays: Number(inviteExpiryDays) || 14,
          forceResendInvite,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Completion workflow failed.');

      const updated = json.project as ClientProject;
      setProjects((prev) =>
        prev.map((p) => (p.id === updated.id ? updated : p))
      );
      await loadProjectDetail(updated.id);

      if (json.reviewInviteSkippedReason) {
        toast.info(
          `Project completed. Note: ${json.reviewInviteSkippedReason}`
        );
      } else if (json.reviewEmail?.sent) {
        toast.success(
          forceResendInvite
            ? 'Fresh review invitation sent via Resend!'
            : 'Project completed & review invitation sent via Resend!'
        );
      } else {
        toast.success(
          forceResendInvite
            ? 'Fresh review invitation generated & queued in Email Outbox.'
            : 'Project completed & review invitation queued in Email Outbox (configure Resend to deliver).'
        );
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Workflow failed.');
    } finally {
      setCompleting(false);
      setResendingInvite(false);
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createQuoteId && !createCustomerId) {
      toast.error('Select an accepted quotation or customer.');
      return;
    }
    setCreatingProject(true);
    try {
      const res = await fetch('/api/admin/projects/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quoteRequestId: createQuoteId || undefined,
          customerId: createQuoteId ? undefined : createCustomerId,
          title: createTitle.trim() || undefined,
          serviceName: createServiceName.trim() || undefined,
          targetCompletionDate: createTargetDate || null,
          seedDefaultMilestones: seedDefaults,
          sendEmail: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not create project.');
      const created = json.project as ClientProject;
      setProjects((prev) => [created, ...prev]);
      setSelectedId(created.id);
      setShowCreateModal(false);
      setCreateQuoteId('');
      setCreateCustomerId('');
      setCreateTitle('');
      setCreateServiceName('');
      setCreateTargetDate('');
      toast.success(`Project ${created.project_reference} created.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Create failed.');
    } finally {
      setCreatingProject(false);
    }
  };

  const selectedCustomer = selected
    ? customerMap.get(selected.customer_id)
    : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-navy-900">
            Client Projects &amp; Milestone Tracking
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage active client deliveries, weighted progress milestones,
            two-way updates, and automated project completion review invitations.
          </p>
        </div>
        <Button
          type="button"
          variant="primary"
          onClick={() => setShowCreateModal(true)}
        >
          <Plus className="h-4 w-4" />
          Activate New Project
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search JX-PRJ reference, title, service, or client..."
            className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-10 text-sm focus:border-royal-600 focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="all">All Statuses</option>
          {(Object.keys(CLIENT_PROJECT_STATUS_LABELS) as ClientProjectStatus[]).map(
            (st) => (
              <option key={st} value={st}>
                {CLIENT_PROJECT_STATUS_LABELS[st]}
              </option>
            )
          )}
        </select>
      </div>

      {/* Master-Detail Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Project List */}
        <div className="space-y-2.5 lg:col-span-4">
          {filteredProjects.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <FolderKanban className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-navy-900">
                No client projects yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Accept a quotation or click &ldquo;Activate New Project&rdquo; to
                start tracking milestones.
              </p>
            </div>
          ) : (
            filteredProjects.map((p) => {
              const cust = customerMap.get(p.customer_id);
              const active = p.id === selectedId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedId(p.id)}
                  className={`w-full rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                    active
                      ? 'border-royal-500 bg-royal-50/50 shadow-sm ring-1 ring-royal-500/30'
                      : 'border-slate-200 bg-white hover:border-royal-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-royal-700">
                      {p.project_reference}
                    </span>
                    <Badge variant={projectBadgeVariant(p.status)}>
                      {CLIENT_PROJECT_STATUS_LABELS[p.status]}
                    </Badge>
                  </div>
                  <div className="mt-1.5 font-semibold text-navy-900 line-clamp-1">
                    {p.title}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {cust ? `${cust.full_name} · ${p.service_name}` : p.service_name}
                  </div>
                  {p.target_completion_date && (
                    <div className="mt-2 flex items-center gap-1 text-[11px] text-slate-400">
                      <Clock className="h-3 w-3" />
                      Target: {formatDate(p.target_completion_date)}
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Right: Project Workspace */}
        <div className="lg:col-span-8">
          {!selected ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
              Select a project on the left to manage milestones, client updates,
              and completion.
            </div>
          ) : (
            <div className="space-y-6">
              {/* Header + Completion Action Card */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-royal-700">
                        {selected.project_reference}
                      </span>
                      <Badge variant={projectBadgeVariant(selected.status)}>
                        {CLIENT_PROJECT_STATUS_LABELS[selected.status]}
                      </Badge>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-navy-900">
                        {weightedProgress}% Weighted Progress
                      </span>
                    </div>
                    <h2 className="mt-1.5 font-display text-xl font-bold text-navy-900">
                      {selected.title}
                    </h2>
                    {selectedCustomer && (
                      <p className="mt-0.5 text-xs text-slate-500">
                        Client: <strong>{selectedCustomer.full_name}</strong> (
                        {selectedCustomer.email})
                        {selectedCustomer.phone
                          ? ` · ${selectedCustomer.phone}`
                          : ''}
                      </p>
                    )}
                  </div>

                  {/* Completion & Review Invite Controls */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs">
                      <span className="text-slate-500">Invite valid:</span>
                      <select
                        value={inviteExpiryDays}
                        onChange={(e) => setInviteExpiryDays(e.target.value)}
                        className="bg-transparent font-semibold text-navy-900 focus:outline-none"
                      >
                        <option value="7">7 days</option>
                        <option value="14">14 days</option>
                        <option value="30">30 days</option>
                      </select>
                    </div>
                    {selected.status !== 'completed' ? (
                      <Button
                        type="button"
                        variant="gold"
                        size="sm"
                        disabled={completing}
                        onClick={() => handleCompleteProject(false)}
                      >
                        {completing ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Award className="h-4 w-4" />
                        )}
                        Mark Complete &amp; Invite Review
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={resendingInvite}
                        onClick={() => handleCompleteProject(true)}
                      >
                        {resendingInvite ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Sparkles className="h-4 w-4 text-gold-600" />
                        )}
                        Resend Review Invitation
                      </Button>
                    )}
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-4">
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-royal-600 to-gold-500 transition-all duration-500"
                      style={{ width: `${weightedProgress}%` }}
                    />
                  </div>
                </div>

                {/* Project Metadata Form */}
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Project Title
                    </label>
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Project Status
                    </label>
                    <select
                      value={editStatus}
                      onChange={(e) =>
                        setEditStatus(e.target.value as ClientProjectStatus)
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      {(
                        Object.keys(
                          CLIENT_PROJECT_STATUS_LABELS
                        ) as ClientProjectStatus[]
                      ).map((st) => (
                        <option key={st} value={st}>
                          {CLIENT_PROJECT_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={editStartDate}
                      onChange={(e) => setEditStartDate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Target Completion Date
                    </label>
                    <input
                      type="date"
                      value={editTargetDate}
                      onChange={(e) => setEditTargetDate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-royal-700">
                      Customer-Visible Project Summary
                    </label>
                    <textarea
                      rows={2}
                      value={editSummary}
                      onChange={(e) => setEditSummary(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-royal-200 bg-royal-50/30 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      Private Internal Notes (Staff Only — NEVER shown to client)
                    </label>
                    <textarea
                      rows={2}
                      value={editInternalNotes}
                      onChange={(e) => setEditInternalNotes(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={savingProject}
                    onClick={() => handleSaveProject('customer_action_required')}
                  >
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                    Request Client Action (Email)
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={savingProject}
                    onClick={() => handleSaveProject()}
                  >
                    {savingProject ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    Save Project
                  </Button>
                </div>
              </div>

              {/* Milestones Section */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-bold text-navy-900">
                      Project Milestones ({milestones.length})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Progress percentage is calculated automatically from
                      completed customer-visible milestone weights.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowAddMilestone((v) => !v)}
                  >
                    <Plus className="h-4 w-4" />
                    Add Milestone
                  </Button>
                </div>

                {showAddMilestone && (
                  <form
                    onSubmit={handleAddMilestone}
                    className="mt-4 grid gap-3 rounded-xl border border-royal-100 bg-royal-50/40 p-4 sm:grid-cols-2"
                  >
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-navy-900">
                        Milestone Title *
                      </label>
                      <input
                        type="text"
                        required
                        value={msTitle}
                        onChange={(e) => setMsTitle(e.target.value)}
                        placeholder="e.g. UI Design Approval"
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-navy-900">
                        Description
                      </label>
                      <input
                        type="text"
                        value={msDescription}
                        onChange={(e) => setMsDescription(e.target.value)}
                        placeholder="Deliverables included in this milestone..."
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900">
                        Progress Weight (0–100)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={msWeight}
                        onChange={(e) => setMsWeight(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy-900">
                        Target Date
                      </label>
                      <input
                        type="date"
                        value={msTargetDate}
                        onChange={(e) => setMsTargetDate(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                      />
                    </div>
                    <div className="flex items-center justify-between sm:col-span-2">
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-navy-900 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={msVisible}
                          onChange={(e) => setMsVisible(e.target.checked)}
                          className="h-4 w-4 rounded"
                        />
                        Visible on customer tracking timeline
                      </label>
                      <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        disabled={savingMilestone}
                      >
                        {savingMilestone ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          'Save Milestone'
                        )}
                      </Button>
                    </div>
                  </form>
                )}

                {loadingDetail ? (
                  <div className="py-8 text-center">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-royal-600" />
                  </div>
                ) : milestones.length === 0 ? (
                  <p className="mt-4 text-xs text-slate-500">
                    No milestones configured yet. Add milestones to calculate
                    live progress on the customer portal.
                  </p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {milestones.map((ms, idx) => (
                      <div
                        key={ms.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/50 p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-bold text-slate-400">
                                #{idx + 1}
                              </span>
                              <span className="text-sm font-bold text-navy-900">
                                {ms.title}
                              </span>
                              <Badge variant={milestoneBadgeVariant(ms.status)}>
                                {MILESTONE_STATUS_LABELS[ms.status]}
                              </Badge>
                              <span className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 border border-slate-200">
                                Weight: {ms.progress_weight}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateMilestone(ms, {
                                    is_customer_visible: !ms.is_customer_visible,
                                  })
                                }
                                title="Toggle customer visibility"
                                className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 border border-slate-200 hover:bg-slate-100 cursor-pointer"
                              >
                                {ms.is_customer_visible ? (
                                  <>
                                    <Eye className="h-3 w-3 text-royal-600" />
                                    Visible
                                  </>
                                ) : (
                                  <>
                                    <EyeOff className="h-3 w-3 text-slate-400" />
                                    Hidden
                                  </>
                                )}
                              </button>
                            </div>
                            {ms.description && (
                              <p className="mt-1 text-xs text-slate-600">
                                {ms.description}
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={ms.status}
                              onChange={(e) => {
                                const next = e.target.value as MilestoneStatus;
                                void handleUpdateMilestone(
                                  ms,
                                  { status: next },
                                  next === 'completed' || next === 'delayed'
                                );
                              }}
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold"
                            >
                              {(
                                Object.keys(
                                  MILESTONE_STATUS_LABELS
                                ) as MilestoneStatus[]
                              ).map((st) => (
                                <option key={st} value={st}>
                                  {MILESTONE_STATUS_LABELS[st]}
                                </option>
                              ))}
                            </select>
                            {ms.status !== 'completed' && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateMilestone(
                                    ms,
                                    { status: 'completed' },
                                    true
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Complete &amp; Notify
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteMilestone(ms)}
                              aria-label={`Delete ${ms.title}`}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {ms.completed_at && (
                          <div className="mt-2 text-[11px] text-emerald-700">
                            Completed {formatDateTime(ms.completed_at)}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Project Messages & Internal Notes */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <h3 className="flex items-center gap-2 font-display text-lg font-bold text-navy-900">
                  <MessageSquare className="h-4 w-4 text-royal-600" />
                  Customer Updates &amp; Private Notes ({messages.length})
                </h3>
                <div className="mt-3 max-h-60 space-y-2.5 overflow-y-auto pr-1">
                  {messages.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      No messages recorded for this project yet.
                    </p>
                  ) : (
                    messages.map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-xl border p-3 text-xs ${
                          m.is_internal
                            ? 'border-amber-200 bg-amber-50/70'
                            : m.sender_type === 'customer'
                              ? 'border-royal-200 bg-royal-50/40'
                              : 'border-slate-200 bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                          <span className="font-bold text-navy-900">
                            {m.sender_name}{' '}
                            {m.is_internal
                              ? '· Private Staff Note'
                              : `· ${m.sender_type}`}
                          </span>
                          <span>{formatDateTime(m.created_at)}</span>
                        </div>
                        <p className="mt-1 whitespace-pre-wrap text-slate-700">
                          {m.body}
                        </p>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={handlePostMessage} className="mt-4 space-y-2">
                  <textarea
                    rows={2}
                    value={msgText}
                    onChange={(e) => setMsgText(e.target.value)}
                    placeholder="Write a customer-visible project update or toggle private internal note..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-royal-600 focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={msgInternal}
                        onChange={(e) => setMsgInternal(e.target.checked)}
                        className="h-4 w-4 rounded"
                      />
                      Private internal note (hidden from customer)
                    </label>
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      disabled={sendingMsg || !msgText.trim()}
                    >
                      {sendingMsg ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                      Post Update
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Create / Activate Project Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-navy-900">
                <Rocket className="h-5 w-5 text-royal-600" />
                Activate Client Project
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateProject} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Link From Quotation (Recommended)
                </label>
                <select
                  value={createQuoteId}
                  onChange={(e) => setCreateQuoteId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">-- Or select a customer below --</option>
                  {eligibleQuotes.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.reference_number} · {q.full_name} ({q.service_name || 'Service'})
                    </option>
                  ))}
                </select>
              </div>

              {!createQuoteId && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Standalone Customer
                  </label>
                  <select
                    value={createCustomerId}
                    onChange={(e) => setCreateCustomerId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="">Select customer...</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.full_name} ({c.email})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Custom Project Title (Optional)
                </label>
                <input
                  type="text"
                  value={createTitle}
                  onChange={(e) => setCreateTitle(e.target.value)}
                  placeholder="Auto-filled from quotation if blank"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Service Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={createServiceName}
                    onChange={(e) => setCreateServiceName(e.target.value)}
                    placeholder="e.g. Website Development"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Target Completion Date
                  </label>
                  <input
                    type="date"
                    value={createTargetDate}
                    onChange={(e) => setCreateTargetDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-navy-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={seedDefaults}
                  onChange={(e) => setSeedDefaults(e.target.checked)}
                  className="h-4 w-4 rounded"
                />
                Create 5 standard weighted milestones (Confirmation → Handover)
              </label>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={creatingProject}
                >
                  {creatingProject ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Mail className="h-4 w-4" />
                  )}
                  Activate &amp; Notify Client
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
