import { createServerSupabaseClient } from '@/lib/supabase/server';
import { parseStringArray } from '@/lib/utils';
import type {
  HeroSlide,
  HeroSlideshowSettings,
  Project,
  QuotationFormQuestion,
  QuotationFormTemplate,
  QuotationPricingRule,
  Service,
  ServiceCategoryRecord,
  ServiceFaq,
  ServiceProcessStep,
  SiteSettings,
  Testimonial,
} from '@/types/database';

export const DEFAULT_HERO_SLIDESHOW_SETTINGS: HeroSlideshowSettings = {
  id: 'default',
  singleton_key: 'default',
  slideshow_enabled: true,
  autoplay_enabled: true,
  default_slide_duration: 5000,
  transition_duration: 700,
  default_transition: 'crossfade',
  default_image_fit: 'cover',
  default_image_position: 'center',
  default_overlay_style: 'gradient',
  default_overlay_opacity: 0.45,
  show_navigation: true,
  show_indicators: true,
  pause_on_hover: true,
  pause_when_hidden: true,
  enable_ken_burns: false,
  respect_reduced_motion: true,
  show_titles: true,
  show_descriptions: true,
  show_buttons: true,
  text_alignment: 'left',
  desktop_image_fit: 'cover',
  tablet_image_fit: 'cover',
  mobile_image_fit: 'cover',
  updated_at: new Date(0).toISOString(),
};

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  company_info: {
    company_name: 'JUPLEX Engineering Technologies',
    short_name: 'JUPLEX',
    tagline:
      'Engineering Technology. Powering Creativity. Building Digital Experiences.',
    logo_url: '',
    about_image_url: '',
    phone_primary: '+234 813 119 6746',
    phone_secondary: '+234 706 056 7594',
    email: 'juplexcreation@gmail.com',
    whatsapp_number: '2347060567594',
    address: 'Abuja, Federal Capital Territory, Nigeria',
    city: 'Abuja, Nigeria',
    working_hours: 'Mon – Sat: 8:00 AM – 6:00 PM (WAT)',
  },
  social_links: {
    facebook: '',
    instagram: '',
    linkedin: '',
    twitter: '',
  },
  footer_info: {
    description:
      'JUPLEX Engineering Technologies delivers dependable IT engineering, creative multimedia, commercial printing, and custom digital software solutions in Abuja, Nigeria.',
    copyright: 'JUPLEX Engineering Technologies. All rights reserved.',
  },
  seo_defaults: {
    default_title:
      'JUPLEX Engineering Technologies | IT, Printing & Digital Solutions in Abuja',
    default_description:
      'JUPLEX Engineering Technologies in Abuja, Nigeria delivers computer engineering & IT support, graphics & branding, DTF & large-format printing, and custom web & software development.',
    keywords:
      'JUPLEX Engineering Technologies, IT support Abuja, computer repair Abuja, DTF printing Abuja, web development Nigeria, branding and printing Abuja',
  },
};

function parseProcessSteps(value: unknown): ServiceProcessStep[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === 'object'
    )
    .map((item) => ({
      title: String(item.title || '').trim(),
      description: String(item.description || '').trim(),
    }))
    .filter((item) => item.title.length > 0);
}

function parseFaqs(value: unknown): ServiceFaq[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === 'object'
    )
    .map((item) => ({
      question: String(item.question || '').trim(),
      answer: String(item.answer || '').trim(),
    }))
    .filter((item) => item.question.length > 0 && item.answer.length > 0);
}

function normalizeService(row: Record<string, unknown>): Service {
  return {
    id: String(row.id),
    title: String(row.title),
    slug: String(row.slug),
    category: row.category as Service['category'],
    category_id: row.category_id ? String(row.category_id) : null,
    short_description: String(row.short_description),
    full_description: String(row.full_description),
    image_url: row.image_url ? String(row.image_url) : null,
    icon: String(row.icon || 'Cpu'),
    features: parseStringArray(row.features),
    benefits: parseStringArray(row.benefits),
    use_cases: parseStringArray(row.use_cases),
    process_steps: parseProcessSteps(row.process_steps),
    gallery: parseStringArray(row.gallery),
    faqs: parseFaqs(row.faqs),
    keywords: parseStringArray(row.keywords),
    synonyms: parseStringArray(row.synonyms),
    is_featured: Boolean(row.is_featured),
    is_published: Boolean(row.is_published),
    display_order: Number(row.display_order || 0),
    seo_title: row.seo_title ? String(row.seo_title) : null,
    seo_description: row.seo_description ? String(row.seo_description) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function normalizeProject(row: Record<string, unknown>): Project {
  return {
    id: String(row.id),
    title: String(row.title),
    slug: String(row.slug),
    category: row.category as Project['category'],
    description: String(row.description),
    cover_image: row.cover_image ? String(row.cover_image) : null,
    gallery: parseStringArray(row.gallery),
    completion_date: row.completion_date ? String(row.completion_date) : null,
    is_sample: Boolean(row.is_sample),
    is_featured: Boolean(row.is_featured),
    is_published: Boolean(row.is_published),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export async function getSiteSettings(): Promise<SiteSettings> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from('site_settings')
      .select('setting_key, setting_value');

    if (error || !data) {
      return DEFAULT_SITE_SETTINGS;
    }

    const merged: SiteSettings = {
      company_info: { ...DEFAULT_SITE_SETTINGS.company_info },
      social_links: { ...DEFAULT_SITE_SETTINGS.social_links },
      footer_info: { ...DEFAULT_SITE_SETTINGS.footer_info },
      seo_defaults: { ...DEFAULT_SITE_SETTINGS.seo_defaults },
    };

    for (const row of data) {
      const key = row.setting_key as keyof SiteSettings;
      if (key in merged && row.setting_value && typeof row.setting_value === 'object') {
        merged[key] = {
          ...merged[key],
          ...(row.setting_value as Record<string, string>),
        } as never;
      }
    }

    return merged;
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
}

export async function getPublishedServices(): Promise<Service[]> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from('services')
      .select('*')
      .eq('is_published', true)
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (error || !data) return [];
    return data.map((row) => normalizeService(row as Record<string, unknown>));
  } catch {
    return [];
  }
}

export async function getServiceBySlug(slug: string): Promise<Service | null> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from('services')
      .select('*')
      .eq('slug', slug)
      .eq('is_published', true)
      .single();

    if (error || !data) return null;
    return normalizeService(data as Record<string, unknown>);
  } catch {
    return null;
  }
}

export async function getPublishedProjects(): Promise<Project[]> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .eq('is_published', true)
      .order('is_featured', { ascending: false })
      .order('created_at', { ascending: false });

    if (error || !data) return [];
    return data.map((row) => normalizeProject(row as Record<string, unknown>));
  } catch {
    return [];
  }
}

export async function getProjectBySlug(slug: string): Promise<Project | null> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .eq('slug', slug)
      .eq('is_published', true)
      .single();

    if (error || !data) return null;
    return normalizeProject(data as Record<string, unknown>);
  } catch {
    return null;
  }
}

export async function getPublishedTestimonials(): Promise<Testimonial[]> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from('testimonials')
      .select('*')
      .eq('is_published', true)
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (error || !data) return [];
    return data as Testimonial[];
  } catch {
    return [];
  }
}

export function normalizeHeroSlide(row: Record<string, unknown>): HeroSlide {
  return {
    id: String(row.id),
    title: String(row.title ?? ''),
    subtitle: row.subtitle ? String(row.subtitle) : null,
    description: row.description ? String(row.description) : null,
    image_url: String(row.image_url),
    mobile_image_url: row.mobile_image_url ? String(row.mobile_image_url) : null,
    storage_path: row.storage_path ? String(row.storage_path) : null,
    mobile_storage_path: row.mobile_storage_path
      ? String(row.mobile_storage_path)
      : null,
    alt_text: String(row.alt_text || 'JUPLEX Engineering Technologies showcase'),
    button_text: row.button_text ? String(row.button_text) : null,
    button_url: row.button_url ? String(row.button_url) : null,
    transition_style: (row.transition_style || 'inherit') as HeroSlide['transition_style'],
    image_fit: (row.image_fit || 'cover') as HeroSlide['image_fit'],
    image_position: String(row.image_position || 'center'),
    tablet_image_position: row.tablet_image_position
      ? String(row.tablet_image_position)
      : null,
    mobile_image_position: row.mobile_image_position
      ? String(row.mobile_image_position)
      : null,
    overlay_style: (row.overlay_style || 'gradient') as HeroSlide['overlay_style'],
    overlay_opacity: Number(row.overlay_opacity ?? 0.45),
    text_alignment: (row.text_alignment || 'left') as HeroSlide['text_alignment'],
    show_title: Boolean(row.show_title ?? true),
    show_description: Boolean(row.show_description ?? true),
    show_button: Boolean(row.show_button ?? true),
    is_featured: Boolean(row.is_featured ?? false),
    display_order: Number(row.display_order ?? 0),
    is_active: Boolean(row.is_active ?? true),
    is_published: Boolean(row.is_published ?? false),
    starts_at: row.starts_at ? String(row.starts_at) : null,
    ends_at: row.ends_at ? String(row.ends_at) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export async function getActiveHeroSlides(): Promise<HeroSlide[]> {
  try {
    const supabase = await createServerSupabaseClient();
    const nowIso = new Date().toISOString();
    const { data, error } = await supabase
      .from('hero_slides')
      .select('*')
      .eq('is_published', true)
      .eq('is_active', true)
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (error || !data) return [];

    return data
      .map((row) => normalizeHeroSlide(row as Record<string, unknown>))
      .filter((slide) => {
        if (slide.starts_at && slide.starts_at > nowIso) return false;
        if (slide.ends_at && slide.ends_at < nowIso) return false;
        return true;
      });
  } catch {
    return [];
  }
}

export async function getHeroSlideshowSettings(): Promise<HeroSlideshowSettings> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from('hero_slideshow_settings')
      .select('*')
      .eq('singleton_key', 'default')
      .single();

    if (error || !data) return DEFAULT_HERO_SLIDESHOW_SETTINGS;
    return {
      ...DEFAULT_HERO_SLIDESHOW_SETTINGS,
      ...(data as Partial<HeroSlideshowSettings>),
      default_overlay_opacity: Number(
        (data as Record<string, unknown>).default_overlay_opacity ?? 0.45
      ),
    };
  } catch {
    return DEFAULT_HERO_SLIDESHOW_SETTINGS;
  }
}

export async function getPublishedServiceCategories(): Promise<ServiceCategoryRecord[]> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from('service_categories')
      .select('*')
      .eq('is_published', true)
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (error || !data) return [];
    return data as ServiceCategoryRecord[];
  } catch {
    return [];
  }
}

export async function getActiveQuotationTemplates(): Promise<QuotationFormTemplate[]> {
  try {
    const supabase = await createServerSupabaseClient();
    const [{ data: templates }, { data: questions }, { data: rules }] =
      await Promise.all([
        supabase
          .from('quotation_form_templates')
          .select('*')
          .eq('is_active', true)
          .order('display_order', { ascending: true }),
        supabase
          .from('quotation_form_questions')
          .select('*')
          .order('display_order', { ascending: true }),
        supabase
          .from('quotation_pricing_rules')
          .select('*')
          .eq('is_enabled', true),
      ]);

    if (!templates) return [];

    const qByTemplate = new Map<string, QuotationFormQuestion[]>();
    for (const q of questions || []) {
      const list = qByTemplate.get(q.template_id) || [];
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
      qByTemplate.set(q.template_id, list);
    }

    const ruleByTemplate = new Map<string, QuotationPricingRule>();
    for (const r of rules || []) {
      ruleByTemplate.set(String(r.template_id), {
        id: String(r.id),
        template_id: String(r.template_id),
        service_id: r.service_id ? String(r.service_id) : null,
        is_enabled: Boolean(r.is_enabled),
        currency: String(r.currency || 'NGN'),
        base_price: Number(r.base_price || 0),
        minimum_charge: Number(r.minimum_charge || 0),
        quantity_field_key: r.quantity_field_key ? String(r.quantity_field_key) : null,
        unit_price: Number(r.unit_price || 0),
        option_modifiers:
          r.option_modifiers && typeof r.option_modifiers === 'object'
            ? (r.option_modifiers as Record<string, Record<string, number>>)
            : {},
        quantity_discounts: Array.isArray(r.quantity_discounts)
          ? r.quantity_discounts
          : [],
        formula_notes: r.formula_notes ? String(r.formula_notes) : null,
        updated_at: String(r.updated_at),
      });
    }

    return templates.map((t) => ({
      id: String(t.id),
      name: String(t.name),
      slug: String(t.slug),
      service_id: t.service_id ? String(t.service_id) : null,
      category_label: String(t.category_label || 'General'),
      description: String(t.description || ''),
      icon: String(t.icon || 'FileText'),
      is_active: Boolean(t.is_active),
      display_order: Number(t.display_order || 0),
      questions: qByTemplate.get(String(t.id)) || [],
      pricing_rule: ruleByTemplate.get(String(t.id)) || null,
    }));
  } catch {
    return [];
  }
}
