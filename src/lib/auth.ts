import { redirect } from 'next/navigation';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { Profile } from '@/types/database';

export async function getAuthenticatedStaff(): Promise<Profile | null> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (profileError || !profile) {
    return null;
  }

  if (profile.role !== 'admin' && profile.role !== 'editor') {
    return null;
  }

  return profile as Profile;
}

export async function requireStaff(): Promise<Profile> {
  const profile = await getAuthenticatedStaff();
  if (!profile) {
    redirect('/admin/login');
  }
  return profile;
}

export async function requireAdmin(): Promise<Profile> {
  const profile = await requireStaff();
  if (profile.role !== 'admin') {
    redirect('/admin?error=admin_required');
  }
  return profile;
}

export async function logAdminActivity(params: {
  actorId: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
}) {
  try {
    const supabase = await createServerSupabaseClient();
    await supabase.from('admin_activity_logs').insert({
      actor_id: params.actorId,
      actor_email: params.actorEmail,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId ?? null,
      summary: params.summary,
    });
  } catch {
    // Non-blocking audit logging
  }
}
