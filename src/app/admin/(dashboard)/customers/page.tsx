import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireStaff } from '@/lib/auth';
import { CustomersManager } from '@/components/admin/CustomersManager';
import type { CustomerRecord } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function AdminCustomersPage() {
  await requireStaff();
  const supabase = await createServerSupabaseClient();

  const [
    { data: customers },
    { data: quotes },
    { data: projects },
    { data: reviews },
    { data: prefs },
  ] = await Promise.all([
    supabase
      .from('customers')
      .select('*')
      .order('created_at', { ascending: false }),
    supabase.from('quote_requests').select('id, customer_id, tracking_status'),
    supabase.from('client_projects').select('id, customer_id, status'),
    supabase.from('reviews').select('id, customer_id, status, rating'),
    supabase.from('notification_preferences').select('*'),
  ]);

  return (
    <CustomersManager
      customers={(customers || []) as CustomerRecord[]}
      quotes={quotes || []}
      projects={projects || []}
      reviews={reviews || []}
      preferences={prefs || []}
    />
  );
}
