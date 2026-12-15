import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/auth';
import { getPublishedServices } from '@/lib/data';
import { QuotationBuilderManager } from '@/components/admin/QuotationBuilderManager';
import type {
  QuotationFormQuestion,
  QuotationFormTemplate,
  QuotationPricingRule,
} from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function AdminQuotationBuilderPage() {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();

  const [
    { data: templates },
    { data: questions },
    { data: rules },
    services,
  ] = await Promise.all([
    supabase
      .from('quotation_form_templates')
      .select('*')
      .order('display_order', { ascending: true }),
    supabase
      .from('quotation_form_questions')
      .select('*')
      .order('display_order', { ascending: true }),
    supabase.from('quotation_pricing_rules').select('*'),
    getPublishedServices(),
  ]);

  const qMap = new Map<string, QuotationFormQuestion[]>();
  for (const q of questions || []) {
    const list = qMap.get(String(q.template_id)) || [];
    list.push({
      id: String(q.id),
      template_id: String(q.template_id),
      field_key: String(q.field_key),
      label: String(q.label),
      field_type: q.field_type,
      placeholder: q.placeholder ? String(q.placeholder) : null,
      help_text: q.help_text ? String(q.help_text) : null,
      options: Array.isArray(q.options) ? q.options : [],
      is_required: Boolean(q.is_required),
      display_order: Number(q.display_order || 0),
    });
    qMap.set(String(q.template_id), list);
  }

  const rMap = new Map<string, QuotationPricingRule>();
  for (const r of rules || []) {
    rMap.set(String(r.template_id), {
      ...(r as unknown as QuotationPricingRule),
      base_price: Number(r.base_price || 0),
      minimum_charge: Number(r.minimum_charge || 0),
      unit_price: Number(r.unit_price || 0),
    });
  }

  const hydrated: QuotationFormTemplate[] = (templates || []).map((t) => ({
    id: String(t.id),
    name: String(t.name),
    slug: String(t.slug),
    service_id: t.service_id ? String(t.service_id) : null,
    category_label: String(t.category_label || 'General'),
    description: String(t.description || ''),
    icon: String(t.icon || 'FileText'),
    is_active: Boolean(t.is_active),
    display_order: Number(t.display_order || 0),
    questions: qMap.get(String(t.id)) || [],
    pricing_rule: rMap.get(String(t.id)) || null,
  }));

  return (
    <QuotationBuilderManager initialTemplates={hydrated} services={services} />
  );
}
