import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireStaff } from '@/lib/auth';
import { ReviewsModerationManager } from '@/components/admin/ReviewsModerationManager';
import type {
  ClientProject,
  CustomerRecord,
  CustomerReview,
} from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function AdminReviewsPage() {
  await requireStaff();
  const supabase = await createServerSupabaseClient();

  const [{ data: reviews }, { data: projects }, { data: customers }] =
    await Promise.all([
      supabase
        .from('reviews')
        .select('*')
        .order('created_at', { ascending: false }),
      supabase
        .from('client_projects')
        .select('id, project_reference, title, service_name'),
      supabase.from('customers').select('id, full_name, email, company_name'),
    ]);

  return (
    <ReviewsModerationManager
      initialReviews={(reviews || []) as CustomerReview[]}
      projects={(projects || []) as Array<Pick<ClientProject, 'id' | 'project_reference' | 'title' | 'service_name'>>}
      customers={(customers || []) as Array<Pick<CustomerRecord, 'id' | 'full_name' | 'email' | 'company_name'>>}
    />
  );
}
