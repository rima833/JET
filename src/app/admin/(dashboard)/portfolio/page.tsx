import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireStaff } from '@/lib/auth';
import { PortfolioManager } from '@/components/admin/PortfolioManager';
import { parseStringArray } from '@/lib/utils';
import type { Project } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function AdminPortfolioPage() {
  const profile = await requireStaff();
  const supabase = await createServerSupabaseClient();

  const { data } = await supabase
    .from('projects')
    .select('*')
    .order('created_at', { ascending: false });

  const normalized: Project[] = (data || []).map((row) => ({
    ...(row as Project),
    gallery: parseStringArray(row.gallery),
  }));

  return (
    <PortfolioManager initialProjects={normalized} userRole={profile.role} />
  );
}
