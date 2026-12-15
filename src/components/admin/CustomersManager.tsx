'use client';

import { useState, useMemo } from 'react';
import { toast } from 'sonner';
import {
  Bell,
  Building2,
  FileSpreadsheet,
  FolderKanban,
  Mail,
  Phone,
  Search,
  Star,
  Users,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Badge } from '@/components/ui/Badge';
import { formatDate } from '@/lib/utils';
import type { CustomerRecord } from '@/types/database';

interface PrefRow {
  id: string;
  customer_id: string;
  milestone_notifications: boolean;
  project_updates: boolean;
  review_reminders: boolean;
  marketing_emails: boolean;
}

export function CustomersManager({
  customers,
  quotes,
  projects,
  reviews,
  preferences,
}: {
  customers: CustomerRecord[];
  quotes: Array<{ id: string; customer_id: string | null; tracking_status: string | null }>;
  projects: Array<{ id: string; customer_id: string; status: string }>;
  reviews: Array<{ id: string; customer_id: string; status: string; rating: number }>;
  preferences: PrefRow[];
}) {
  const [search, setSearch] = useState('');
  const [prefsMap, setPrefsMap] = useState<Record<string, PrefRow>>(() => {
    const m: Record<string, PrefRow> = {};
    preferences.forEach((p) => {
      m[p.customer_id] = p;
    });
    return m;
  });
  const [savingId, setSavingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.full_name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.company_name || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q)
    );
  }, [customers, search]);

  const togglePref = async (
    customerId: string,
    field:
      | 'milestone_notifications'
      | 'project_updates'
      | 'review_reminders'
      | 'marketing_emails'
  ) => {
    setSavingId(`${customerId}:${field}`);
    try {
      const existing = prefsMap[customerId];
      const nextVal = existing ? !existing[field] : field !== 'marketing_emails';
      const supabase = createClient();

      const { data, error } = await supabase
        .from('notification_preferences')
        .upsert(
          {
            customer_id: customerId,
            milestone_notifications:
              existing?.milestone_notifications ?? true,
            project_updates: existing?.project_updates ?? true,
            review_reminders: existing?.review_reminders ?? true,
            marketing_emails: existing?.marketing_emails ?? false,
            [field]: nextVal,
          },
          { onConflict: 'customer_id' }
        )
        .select('*')
        .single();

      if (error) throw error;
      setPrefsMap((prev) => ({ ...prev, [customerId]: data as PrefRow }));
      toast.success('Updated customer notification preference.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-navy-900">
          Customers &amp; Notification Preferences
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Unified directory of JUPLEX clients linked across quotations, active
          projects, verified reviews, and email communication consent.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer name, email, company, or phone..."
            className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-10 text-sm focus:border-royal-600 focus:outline-none"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Users className="mx-auto h-9 w-9 text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-navy-900">
            No matching customers found
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((cust) => {
            const custQuotes = quotes.filter((q) => q.customer_id === cust.id);
            const custProjects = projects.filter(
              (p) => p.customer_id === cust.id
            );
            const activeProjects = custProjects.filter(
              (p) => p.status !== 'completed' && p.status !== 'cancelled'
            ).length;
            const completedProjects = custProjects.filter(
              (p) => p.status === 'completed'
            ).length;
            const custReviews = reviews.filter(
              (r) => r.customer_id === cust.id
            );
            const pref = prefsMap[cust.id] || {
              milestone_notifications: true,
              project_updates: true,
              review_reminders: true,
              marketing_emails: false,
            };

            return (
              <div
                key={cust.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-navy-900">
                      {cust.full_name}
                    </h2>
                    {cust.company_name && (
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                        <Building2 className="h-3.5 w-3.5" />
                        {cust.company_name}
                      </div>
                    )}
                    <div className="mt-1.5 flex flex-wrap gap-3 text-xs">
                      <a
                        href={`mailto:${cust.email}`}
                        className="inline-flex items-center gap-1 font-medium text-royal-600 hover:underline"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        {cust.email}
                      </a>
                      {cust.phone && (
                        <span className="inline-flex items-center gap-1 text-slate-600">
                          <Phone className="h-3.5 w-3.5" />
                          {cust.phone}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    Since {formatDate(cust.created_at)}
                  </span>
                </div>

                {/* Activity Badges */}
                <div className="mt-4 flex flex-wrap gap-2">
                  <Badge variant="royal">
                    <FileSpreadsheet className="mr-1 h-3 w-3" />
                    {custQuotes.length} Quotes
                  </Badge>
                  <Badge variant="gold">
                    <FolderKanban className="mr-1 h-3 w-3" />
                    {activeProjects} Active · {completedProjects} Completed
                  </Badge>
                  {custReviews.length > 0 && (
                    <Badge variant="green">
                      <Star className="mr-1 h-3 w-3" />
                      {custReviews.length} Review
                      {custReviews.length > 1 ? 's' : ''}
                    </Badge>
                  )}
                </div>

                {/* Notification Preferences */}
                <div className="mt-4 border-t border-slate-100 pt-3">
                  <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <Bell className="h-3 w-3" />
                    Non-Essential Email Preferences
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        ['milestone_notifications', 'Milestones'],
                        ['project_updates', 'Project Updates'],
                        ['review_reminders', 'Review Reminders'],
                        ['marketing_emails', 'Marketing'],
                      ] as const
                    ).map(([key, label]) => {
                      const on = Boolean(pref[key]);
                      return (
                        <button
                          key={key}
                          type="button"
                          disabled={savingId === `${cust.id}:${key}`}
                          onClick={() => togglePref(cust.id, key)}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                            on
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-slate-200 bg-slate-50 text-slate-500'
                          }`}
                        >
                          {label}: {on ? 'ON' : 'OFF'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
