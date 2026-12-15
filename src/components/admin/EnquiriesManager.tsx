'use client';

import { useState, useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import {
  Loader2,
  Mail,
  Phone,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatDateTime } from '@/lib/utils';
import type { Enquiry, EnquiryStatus, UserRole } from '@/types/database';

const STATUS_OPTIONS: EnquiryStatus[] = [
  'new',
  'in_progress',
  'resolved',
  'closed',
];

function getStatusVariant(status: EnquiryStatus) {
  switch (status) {
    case 'new':
      return 'gold';
    case 'in_progress':
      return 'royal';
    case 'resolved':
      return 'green';
    default:
      return 'slate';
  }
}

export function EnquiriesManager({
  initialEnquiries,
  userRole,
}: {
  initialEnquiries: Enquiry[];
  userRole: UserRole;
}) {
  const [enquiries, setEnquiries] = useState<Enquiry[]>(initialEnquiries);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selected, setSelected] = useState<Enquiry | null>(null);
  const [editStatus, setEditStatus] = useState<EnquiryStatus>('new');
  const [editNotes, setEditNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel('juplex-enquiries-manager')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'enquiries' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const incoming = payload.new as Enquiry;
            setEnquiries((prev) =>
              prev.some((e) => e.id === incoming.id) ? prev : [incoming, ...prev]
            );
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as Enquiry;
            setEnquiries((prev) =>
              prev.map((e) => (e.id === updated.id ? updated : e))
            );
            setSelected((curr) => (curr?.id === updated.id ? updated : curr));
          } else if (payload.eventType === 'DELETE') {
            const removed = payload.old as { id: string };
            setEnquiries((prev) => prev.filter((e) => e.id !== removed.id));
            setSelected((curr) => (curr?.id === removed.id ? null : curr));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const filtered = useMemo(() => {
    return enquiries.filter((item) => {
      const matchesStatus =
        statusFilter === 'all' || item.status === statusFilter;
      const q = search.trim().toLowerCase();
      const matchesQuery =
        !q ||
        item.reference_number.toLowerCase().includes(q) ||
        item.full_name.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [enquiries, search, statusFilter]);

  const openDetails = (enquiry: Enquiry) => {
    setSelected(enquiry);
    setEditStatus(enquiry.status);
    setEditNotes(enquiry.internal_notes || '');
  };

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('enquiries')
        .update({
          status: editStatus,
          internal_notes: editNotes.trim() || null,
        })
        .eq('id', selected.id)
        .select('*')
        .single();

      if (error) throw error;
      const updated = data as Enquiry;
      setEnquiries((prev) =>
        prev.map((e) => (e.id === updated.id ? updated : e))
      );
      setSelected(updated);
      toast.success(`Updated ${updated.reference_number}.`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to update enquiry.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (enquiry: Enquiry) => {
    if (userRole !== 'admin') {
      toast.error('Only administrators can delete enquiries.');
      return;
    }
    if (
      !window.confirm(
        `Permanently delete enquiry ${enquiry.reference_number} from ${enquiry.full_name}?`
      )
    ) {
      return;
    }

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('enquiries')
        .delete()
        .eq('id', enquiry.id);
      if (error) throw error;
      setEnquiries((prev) => prev.filter((e) => e.id !== enquiry.id));
      if (selected?.id === enquiry.id) setSelected(null);
      toast.success(`Deleted ${enquiry.reference_number}.`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to delete enquiry.'
      );
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-navy-900">
          Customer Enquiries
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Live-synced contact enquiries with status tracking and internal staff
          notes.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reference, name, email, or subject..."
            className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-10 text-sm focus:border-royal-600 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {(['all', ...STATUS_OPTIONS] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                statusFilter === status
                  ? 'bg-royal-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {status.replace('_', ' ')}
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
                <th className="px-5 py-3.5">Customer</th>
                <th className="px-5 py-3.5">Subject</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Received</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-sm text-slate-500"
                  >
                    No enquiries match your current filter.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-slate-50/70"
                  >
                    <td className="px-5 py-4 font-mono text-xs font-semibold text-royal-700">
                      {item.reference_number}
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-semibold text-navy-900">
                        {item.full_name}
                      </div>
                      <div className="text-xs text-slate-500">{item.email}</div>
                    </td>
                    <td className="max-w-xs truncate px-5 py-4 font-medium text-slate-800">
                      {item.subject}
                    </td>
                    <td className="px-5 py-4">
                      <Badge variant={getStatusVariant(item.status)}>
                        {item.status.replace('_', ' ')}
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
                          onClick={() => openDetails(item)}
                        >
                          Open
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
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Details Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <span className="font-mono text-xs font-bold text-royal-600">
                  {selected.reference_number}
                </span>
                <h2 className="mt-1 font-display text-xl font-bold text-navy-900">
                  {selected.subject}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Submitted {formatDateTime(selected.created_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close details"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-5">
              <div className="grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
                <div>
                  <span className="text-xs font-semibold uppercase text-slate-500">
                    Customer
                  </span>
                  <p className="font-semibold text-navy-900">
                    {selected.full_name}
                  </p>
                </div>
                <div className="space-y-1">
                  <a
                    href={`mailto:${selected.email}`}
                    className="flex items-center gap-1.5 text-xs font-medium text-royal-600 hover:underline"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    {selected.email}
                  </a>
                  <a
                    href={`tel:${selected.phone.replace(/\s+/g, '')}`}
                    className="flex items-center gap-1.5 text-xs font-medium text-navy-900 hover:underline"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    {selected.phone}
                  </a>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Customer Message
                </h3>
                <div className="mt-2 whitespace-pre-wrap rounded-xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-800">
                  {selected.message}
                </div>
              </div>

              <div className="grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="enq-status"
                    className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
                  >
                    Workflow Status
                  </label>
                  <select
                    id="enq-status"
                    value={editStatus}
                    onChange={(e) =>
                      setEditStatus(e.target.value as EnquiryStatus)
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-royal-600 focus:outline-none"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt.replace('_', ' ')}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="enq-notes"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
                >
                  Internal Staff Notes (Never visible to customers)
                </label>
                <textarea
                  id="enq-notes"
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Record follow-up actions, assigned engineer, or resolution summary..."
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-royal-600 focus:outline-none"
                />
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
                onClick={handleSave}
                disabled={saving}
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Save Changes
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
