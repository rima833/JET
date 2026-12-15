import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireStaff } from '@/lib/auth';
import { ServicesManager } from '@/components/admin/ServicesManager';
import { parseStringArray } from '@/lib/utils';
import type {
  Service,
  ServiceCategoryRecord,
  ServiceFaq,
  ServiceProcessStep,
} from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function AdminServicesPage() {
  const profile = await requireStaff();
  const supabase = await createServerSupabaseClient();

  const [{ data: servicesData }, { data: categoriesData }] = await Promise.all([
    supabase
      .from('services')
      .select('*')
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: true }),
    supabase
      .from('service_categories')
      .select('*')
      .order('display_order', { ascending: true }),
  ]);

  const normalized: Service[] = (servicesData || []).map((row) => ({
    ...(row as Service),
    features: parseStringArray(row.features),
    benefits: parseStringArray(row.benefits),
    use_cases: parseStringArray(row.use_cases),
    gallery: parseStringArray(row.gallery),
    keywords: parseStringArray(row.keywords),
    synonyms: parseStringArray(row.synonyms),
    process_steps: Array.isArray(row.process_steps)
      ? (row.process_steps as ServiceProcessStep[])
      : [],
    faqs: Array.isArray(row.faqs) ? (row.faqs as ServiceFaq[]) : [],
  }));

  return (
    <ServicesManager
      initialServices={normalized}
      initialCategories={(categoriesData || []) as ServiceCategoryRecord[]}
      userRole={profile.role}
    />
  );
}
