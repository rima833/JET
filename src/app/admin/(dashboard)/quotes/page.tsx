import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireStaff } from '@/lib/auth';
import { QuotesManager } from '@/components/admin/QuotesManager';
import type { QuoteRequest } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function AdminQuotesPage() {
  const profile = await requireStaff();
  const supabase = await createServerSupabaseClient();

  const { data } = await supabase
    .from('quote_requests')
    .select('*')
    .order('created_at', { ascending: false });

  return (
    <QuotesManager
      initialQuotes={(data || []) as QuoteRequest[]}
      userRole={profile.role}
    />
  );
}
