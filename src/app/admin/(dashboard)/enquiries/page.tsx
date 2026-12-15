import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireStaff } from '@/lib/auth';
import { EnquiriesManager } from '@/components/admin/EnquiriesManager';
import type { Enquiry } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function AdminEnquiriesPage() {
  const profile = await requireStaff();
  const supabase = await createServerSupabaseClient();

  const { data } = await supabase
    .from('enquiries')
    .select('*')
    .order('created_at', { ascending: false });

  return (
    <EnquiriesManager
      initialEnquiries={(data || []) as Enquiry[]}
      userRole={profile.role}
    />
  );
}
