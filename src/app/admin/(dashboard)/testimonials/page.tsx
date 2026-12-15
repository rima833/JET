import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireStaff } from '@/lib/auth';
import { TestimonialsManager } from '@/components/admin/TestimonialsManager';
import type { Testimonial } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function AdminTestimonialsPage() {
  const profile = await requireStaff();
  const supabase = await createServerSupabaseClient();

  const { data } = await supabase
    .from('testimonials')
    .select('*')
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: false });

  return (
    <TestimonialsManager
      initialTestimonials={(data || []) as Testimonial[]}
      userRole={profile.role}
    />
  );
}
