import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireStaff } from '@/lib/auth';
import { ProjectsManager } from '@/components/admin/ProjectsManager';
import type {
  ClientProject,
  CustomerRecord,
  QuoteRequest,
} from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function AdminProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>;
}) {
  await requireStaff();
  const params = await searchParams;
  const supabase = await createServerSupabaseClient();

  const [{ data: projects }, { data: customers }, { data: acceptedQuotes }] =
    await Promise.all([
      supabase
        .from('client_projects')
        .select('*')
        .order('created_at', { ascending: false }),
      supabase
        .from('customers')
        .select('*')
        .order('created_at', { ascending: false }),
      supabase
        .from('quote_requests')
        .select('*')
        .in('tracking_status', ['accepted', 'quotation_sent', 'under_review'])
        .order('created_at', { ascending: false }),
    ]);

  return (
    <ProjectsManager
      initialProjects={(projects || []) as ClientProject[]}
      customers={(customers || []) as CustomerRecord[]}
      eligibleQuotes={(acceptedQuotes || []) as QuoteRequest[]}
      initialSelectedProjectId={params.project || null}
    />
  );
}
