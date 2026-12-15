'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  ArrowDown,
  ArrowUp,
  Calculator,
  Check,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Eye,
  FilePlus2,
  Globe,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Save,
  Search,
  Settings2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  AVAILABLE_SERVICE_ICONS,
  ServiceIcon,
} from '@/components/brand/ServiceIcon';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { calculatePricingEstimate } from '@/lib/pricing';
import { cn, formatNGN, slugify } from '@/lib/utils';
import type {
  QuotationFormQuestion,
  QuotationFormTemplate,
  QuotationPricingRule,
  QuotationQuestionType,
  Service,
} from '@/types/database';

const FIELD_TYPE_META: Array<{
  type: QuotationQuestionType;
  label: string;
  hint: string;
}> = [
  { type: 'text', label: 'Short Text', hint: 'Single-line answer' },
  { type: 'textarea', label: 'Long Text', hint: 'Multi-line notes' },
  { type: 'select', label: 'Dropdown', hint: 'Pick 1 from list' },
  { type: 'radio', label: 'Single Choice', hint: 'Clickable radio cards' },
  { type: 'checkbox', label: 'Checkboxes', hint: 'Select multiple' },
  { type: 'number', label: 'Number / Qty', hint: 'Quantities & counts' },
  { type: 'date', label: 'Date Picker', hint: 'Event or target date' },
  { type: 'file', label: 'File Upload', hint: 'Artwork / PDF brief' },
];

const PRESET_CATEGORIES = [
  'IT and Computer Services',
  'Graphics and Multimedia',
  'Printing and Customisation',
  'Digital Development',
  'General & Custom Services',
];

type BuilderTab = 'questions' | 'pricing' | 'settings' | 'preview';

function buildEmptyPricingRule(tpl: QuotationFormTemplate): QuotationPricingRule {
  return (
    tpl.pricing_rule || {
      id: '',
      template_id: tpl.id,
      service_id: tpl.service_id,
      is_enabled: false,
      currency: 'NGN',
      base_price: 0,
      minimum_charge: 0,
      quantity_field_key: '',
      unit_price: 0,
      option_modifiers: {},
      quantity_discounts: [],
      formula_notes: '',
      updated_at: '',
    }
  );
}

export function QuotationBuilderManager({
  initialTemplates,
  services,
}: {
  initialTemplates: QuotationFormTemplate[];
  services: Service[];
}) {
  const [templates, setTemplates] =
    useState<QuotationFormTemplate[]>(initialTemplates);
  const [selectedId, setSelectedId] = useState<string>(
    initialTemplates[0]?.id || ''
  );
  const [activeTab, setActiveTab] = useState<BuilderTab>('questions');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>(
    'all'
  );
  const [saving, setSaving] = useState(false);

  // Create From Scratch modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newCategory, setNewCategory] = useState(PRESET_CATEGORIES[0]);
  const [newIcon, setNewIcon] = useState('Layers');
  const [newDescription, setNewDescription] = useState('');
  const [newServiceId, setNewServiceId] = useState('');
  const [newPublishNow, setNewPublishNow] = useState(false);

  // Add new question state
  const [qLabel, setQLabel] = useState('');
  const [qKey, setQKey] = useState('');
  const [qType, setQType] = useState<QuotationQuestionType>('text');
  const [qPlaceholder, setQPlaceholder] = useState('');
  const [qHelpText, setQHelpText] = useState('');
  const [qOptionsText, setQOptionsText] = useState('');
  const [qRequired, setQRequired] = useState(false);

  // Inline edit existing question state
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(
    null
  );
  const [editQLabel, setEditQLabel] = useState('');
  const [editQType, setEditQType] = useState<QuotationQuestionType>('text');
  const [editQPlaceholder, setEditQPlaceholder] = useState('');
  const [editQHelpText, setEditQHelpText] = useState('');
  const [editQOptionsText, setEditQOptionsText] = useState('');
  const [editQRequired, setEditQRequired] = useState(false);

  const selected = templates.find((t) => t.id === selectedId) || null;

  // Settings & Pricing drafts for selected template
  const [settingsDraft, setSettingsDraft] = useState<{
    name: string;
    slug: string;
    category_label: string;
    description: string;
    icon: string;
    service_id: string;
    display_order: number;
  } | null>(
    selected
      ? {
          name: selected.name,
          slug: selected.slug,
          category_label: selected.category_label,
          description: selected.description,
          icon: selected.icon,
          service_id: selected.service_id || '',
          display_order: selected.display_order,
        }
      : null
  );

  const [pricingDraft, setPricingDraft] = useState<QuotationPricingRule | null>(
    selected ? buildEmptyPricingRule(selected) : null
  );

  // Live Preview interactive answers
  const [previewAnswers, setPreviewAnswers] = useState<Record<string, unknown>>(
    {}
  );

  const selectTemplate = (tpl: QuotationFormTemplate) => {
    setSelectedId(tpl.id);
    setEditingQuestionId(null);
    setPreviewAnswers({});
    setSettingsDraft({
      name: tpl.name,
      slug: tpl.slug,
      category_label: tpl.category_label,
      description: tpl.description,
      icon: tpl.icon,
      service_id: tpl.service_id || '',
      display_order: tpl.display_order,
    });
    setPricingDraft(buildEmptyPricingRule(tpl));
  };

  const revalidate = async () => {
    await fetch('/api/admin/revalidate', { method: 'POST' }).catch(() => {});
  };

  const filteredTemplates = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return templates.filter((t) => {
      if (statusFilter === 'published' && !t.is_active) return false;
      if (statusFilter === 'draft' && t.is_active) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.category_label.toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q)
      );
    });
  }, [templates, searchTerm, statusFilter]);

  const stats = useMemo(() => {
    const published = templates.filter((t) => t.is_active).length;
    const drafts = templates.length - published;
    const totalQuestions = templates.reduce(
      (sum, t) => sum + t.questions.length,
      0
    );
    const activePricing = templates.filter(
      (t) => t.pricing_rule?.is_enabled
    ).length;
    return {
      total: templates.length,
      published,
      drafts,
      totalQuestions,
      activePricing,
    };
  }, [templates]);

  const previewEstimate = useMemo(() => {
    if (!pricingDraft?.is_enabled) return null;
    return calculatePricingEstimate(pricingDraft, previewAnswers);
  }, [pricingDraft, previewAnswers]);

  // CREATE BRAND NEW FORM FROM SCRATCH
  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      toast.error('Please enter a form name.');
      return;
    }
    setSaving(true);
    try {
      const cleanSlug =
        slugify(newSlug.trim() || newName.trim()) ||
        `form-${Date.now().toString(36)}`;
      const supabase = createClient();
      const { data, error } = await supabase
        .from('quotation_form_templates')
        .insert({
          name: newName.trim(),
          slug: cleanSlug,
          category_label: newCategory.trim() || 'General & Custom Services',
          description:
            newDescription.trim() ||
            `Custom quotation specifications for ${newName.trim()}.`,
          icon: newIcon || 'Layers',
          service_id: newServiceId || null,
          is_active: newPublishNow,
          display_order: templates.length + 1,
        })
        .select('*')
        .single();

      if (error) throw error;

      const created: QuotationFormTemplate = {
        id: String(data.id),
        name: String(data.name),
        slug: String(data.slug),
        service_id: data.service_id ? String(data.service_id) : null,
        category_label: String(data.category_label || 'General'),
        description: String(data.description || ''),
        icon: String(data.icon || 'Layers'),
        is_active: Boolean(data.is_active),
        display_order: Number(data.display_order || templates.length + 1),
        questions: [],
        pricing_rule: null,
      };

      setTemplates((prev) => [...prev, created]);
      selectTemplate(created);
      setActiveTab('questions');
      setShowCreateModal(false);
      setNewName('');
      setNewSlug('');
      setNewDescription('');
      setNewServiceId('');
      setNewPublishNow(false);

      await revalidate();
      toast.success(
        created.is_active
          ? `"${created.name}" created and published live!`
          : `"${created.name}" created as Draft. Add questions and publish when ready.`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Could not create quotation form.'
      );
    } finally {
      setSaving(false);
    }
  };

  // PUBLISH / MOVE TO DRAFT
  const handleToggleTemplateActive = async (tpl: QuotationFormTemplate) => {
    setSaving(true);
    try {
      const nextActive = !tpl.is_active;
      const supabase = createClient();
      const { error } = await supabase
        .from('quotation_form_templates')
        .update({ is_active: nextActive })
        .eq('id', tpl.id);
      if (error) throw error;
      setTemplates((prev) =>
        prev.map((t) => (t.id === tpl.id ? { ...t, is_active: nextActive } : t))
      );
      await revalidate();
      toast.success(
        nextActive
          ? `"${tpl.name}" is now Published Live on /request-a-quote!`
          : `"${tpl.name}" moved to Draft (hidden from public wizard).`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setSaving(false);
    }
  };

  // DELETE TEMPLATE
  const handleDeleteTemplate = async (tpl: QuotationFormTemplate) => {
    if (
      !window.confirm(
        `Permanently delete "${tpl.name}" and all ${tpl.questions.length} of its questions? Existing submitted customer quotes will remain preserved.`
      )
    ) {
      return;
    }
    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('quotation_form_templates')
        .delete()
        .eq('id', tpl.id);
      if (error) throw error;

      const remaining = templates.filter((t) => t.id !== tpl.id);
      setTemplates(remaining);
      if (remaining[0]) {
        selectTemplate(remaining[0]);
      } else {
        setSelectedId('');
        setSettingsDraft(null);
        setPricingDraft(null);
      }
      await revalidate();
      toast.success(`Deleted "${tpl.name}".`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setSaving(false);
    }
  };

  // SAVE FORM SETTINGS & METADATA
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !settingsDraft) return;
    if (!settingsDraft.name.trim()) {
      toast.error('Form name cannot be empty.');
      return;
    }
    setSaving(true);
    try {
      const cleanSlug =
        slugify(settingsDraft.slug.trim() || settingsDraft.name.trim()) ||
        selected.slug;
      const supabase = createClient();
      const { error } = await supabase
        .from('quotation_form_templates')
        .update({
          name: settingsDraft.name.trim(),
          slug: cleanSlug,
          category_label: settingsDraft.category_label.trim() || 'General',
          description: settingsDraft.description.trim(),
          icon: settingsDraft.icon || 'Layers',
          service_id: settingsDraft.service_id || null,
          display_order: Number(settingsDraft.display_order) || 0,
        })
        .eq('id', selected.id);

      if (error) throw error;

      setTemplates((prev) =>
        prev
          .map((t) =>
            t.id === selected.id
              ? {
                  ...t,
                  name: settingsDraft.name.trim(),
                  slug: cleanSlug,
                  category_label:
                    settingsDraft.category_label.trim() || 'General',
                  description: settingsDraft.description.trim(),
                  icon: settingsDraft.icon || 'Layers',
                  service_id: settingsDraft.service_id || null,
                  display_order: Number(settingsDraft.display_order) || 0,
                }
              : t
          )
          .sort((a, b) => a.display_order - b.display_order)
      );
      setSettingsDraft((prev) => (prev ? { ...prev, slug: cleanSlug } : prev));
      await revalidate();
      toast.success('Form details saved and published.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save form details.');
    } finally {
      setSaving(false);
    }
  };

  // ADD QUESTION
  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !qLabel.trim()) return;
    setSaving(true);
    try {
      const fieldKey = (
        qKey.trim() || slugify(qLabel).replace(/-/g, '_')
      ).replace(/[^a-z0-9_]/g, '');

      const options = ['select', 'radio', 'checkbox'].includes(qType)
        ? qOptionsText
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean)
            .map((label) => ({
              label,
              value: slugify(label).replace(/-/g, '_'),
            }))
        : [];

      if (['select', 'radio', 'checkbox'].includes(qType) && options.length === 0) {
        toast.error('Please enter at least one option (one per line).');
        setSaving(false);
        return;
      }

      const supabase = createClient();
      const { data, error } = await supabase
        .from('quotation_form_questions')
        .insert({
          template_id: selected.id,
          field_key: fieldKey || `field_${Date.now().toString(36)}`,
          label: qLabel.trim(),
          field_type: qType,
          placeholder: qPlaceholder.trim() || null,
          help_text: qHelpText.trim() || null,
          options,
          is_required: qRequired,
          display_order: selected.questions.length + 1,
        })
        .select('*')
        .single();

      if (error) throw error;
      const newQ = data as QuotationFormQuestion;
      setTemplates((prev) =>
        prev.map((t) =>
          t.id === selected.id
            ? { ...t, questions: [...t.questions, newQ] }
            : t
        )
      );
      setQLabel('');
      setQKey('');
      setQPlaceholder('');
      setQHelpText('');
      setQOptionsText('');
      setQRequired(false);
      await revalidate();
      toast.success(`Added "${newQ.label}" to form.`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to add question.'
      );
    } finally {
      setSaving(false);
    }
  };

  // START EDIT QUESTION
  const startEditQuestion = (q: QuotationFormQuestion) => {
    setEditingQuestionId(q.id);
    setEditQLabel(q.label);
    setEditQType(q.field_type);
    setEditQPlaceholder(q.placeholder || '');
    setEditQHelpText(q.help_text || '');
    setEditQOptionsText(q.options.map((o) => o.label).join('\n'));
    setEditQRequired(q.is_required);
  };

  // SAVE EDITED QUESTION
  const handleSaveEditQuestion = async (questionId: string) => {
    if (!selected || !editQLabel.trim()) return;
    setSaving(true);
    try {
      const options = ['select', 'radio', 'checkbox'].includes(editQType)
        ? editQOptionsText
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean)
            .map((label) => ({
              label,
              value: slugify(label).replace(/-/g, '_'),
            }))
        : [];

      const supabase = createClient();
      const { error } = await supabase
        .from('quotation_form_questions')
        .update({
          label: editQLabel.trim(),
          field_type: editQType,
          placeholder: editQPlaceholder.trim() || null,
          help_text: editQHelpText.trim() || null,
          options,
          is_required: editQRequired,
        })
        .eq('id', questionId);

      if (error) throw error;

      setTemplates((prev) =>
        prev.map((t) =>
          t.id === selected.id
            ? {
                ...t,
                questions: t.questions.map((q) =>
                  q.id === questionId
                    ? {
                        ...q,
                        label: editQLabel.trim(),
                        field_type: editQType,
                        placeholder: editQPlaceholder.trim() || null,
                        help_text: editQHelpText.trim() || null,
                        options,
                        is_required: editQRequired,
                      }
                    : q
                ),
              }
            : t
        )
      );
      setEditingQuestionId(null);
      await revalidate();
      toast.success('Question updated.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSaving(false);
    }
  };

  // REORDER QUESTIONS (UP / DOWN)
  const handleMoveQuestion = async (index: number, delta: -1 | 1) => {
    if (!selected) return;
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= selected.questions.length) return;

    const reordered = [...selected.questions];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    const updated = reordered.map((q, i) => ({ ...q, display_order: i + 1 }));

    // Optimistic UI update
    setTemplates((prev) =>
      prev.map((t) => (t.id === selected.id ? { ...t, questions: updated } : t))
    );

    try {
      const supabase = createClient();
      await Promise.all(
        updated.map((q) =>
          supabase
            .from('quotation_form_questions')
            .update({ display_order: q.display_order })
            .eq('id', q.id)
        )
      );
      await revalidate();
    } catch {
      toast.error('Could not save question order.');
    }
  };

  // DELETE QUESTION
  const handleDeleteQuestion = async (questionId: string) => {
    if (!selected) return;
    if (!window.confirm('Remove this question from the quotation form?')) {
      return;
    }
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('quotation_form_questions')
        .delete()
        .eq('id', questionId);
      if (error) throw error;
      setTemplates((prev) =>
        prev.map((t) =>
          t.id === selected.id
            ? {
                ...t,
                questions: t.questions.filter((q) => q.id !== questionId),
              }
            : t
        )
      );
      await revalidate();
      toast.success('Question removed.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  // SAVE PRICING RULE
  const handleSavePricingRule = async () => {
    if (!selected || !pricingDraft) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const payload = {
        template_id: selected.id,
        service_id: selected.service_id,
        is_enabled: pricingDraft.is_enabled,
        currency: 'NGN',
        base_price: Number(pricingDraft.base_price) || 0,
        minimum_charge: Number(pricingDraft.minimum_charge) || 0,
        quantity_field_key: pricingDraft.quantity_field_key?.trim() || null,
        unit_price: Number(pricingDraft.unit_price) || 0,
        option_modifiers: pricingDraft.option_modifiers || {},
        quantity_discounts: pricingDraft.quantity_discounts || [],
        formula_notes: pricingDraft.formula_notes?.trim() || null,
      };

      const { data, error } = await supabase
        .from('quotation_pricing_rules')
        .upsert(payload, { onConflict: 'template_id' })
        .select('*')
        .single();

      if (error) throw error;
      const savedRule = data as unknown as QuotationPricingRule;
      setTemplates((prev) =>
        prev.map((t) =>
          t.id === selected.id ? { ...t, pricing_rule: savedRule } : t
        )
      );
      setPricingDraft(savedRule);
      await revalidate();
      toast.success('NGN pricing rules saved and published.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const numberQuestions = useMemo(
    () => selected?.questions.filter((q) => q.field_type === 'number') || [],
    [selected]
  );

  const choiceQuestions = useMemo(
    () =>
      selected?.questions.filter((q) =>
        ['select', 'radio', 'checkbox'].includes(q.field_type)
      ) || [],
    [selected]
  );

  const updateOptionModifier = (
    fieldKey: string,
    optionValue: string,
    amountStr: string
  ) => {
    const amount = Number(amountStr);
    setPricingDraft((prev) => {
      if (!prev) return prev;
      const next = { ...(prev.option_modifiers || {}) };
      const fieldMap = { ...(next[fieldKey] || {}) };
      if (!amountStr || Number.isNaN(amount) || amount === 0) {
        delete fieldMap[optionValue];
      } else {
        fieldMap[optionValue] = amount;
      }
      if (Object.keys(fieldMap).length === 0) {
        delete next[fieldKey];
      } else {
        next[fieldKey] = fieldMap;
      }
      return { ...prev, option_modifiers: next };
    });
  };

  return (
    <div className="space-y-6">
      {/* EXECUTIVE STUDIO BANNER */}
      <div className="relative overflow-hidden rounded-3xl border border-navy-800 bg-gradient-to-br from-navy-950 via-navy-900 to-royal-950 p-6 text-white shadow-xl shadow-navy-950/15 sm:p-7">
        <div className="bg-navy-grid pointer-events-none absolute inset-0 opacity-60" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-60 w-60 rounded-full bg-royal-500/20 blur-3xl"
        />

        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/30 bg-gold-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-gold-300">
              <Sparkles className="h-3 w-3" />
              No-Code Quotation Studio
            </div>
            <h1 className="mt-2.5 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              Quotation Form Builder &amp; Pricing Engine
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-300">
              Create quotation forms from scratch, design tailored questions,
              configure optional NGN estimates, preview live, and publish
              straight to your public wizard.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="gold"
              size="md"
              onClick={() => setShowCreateModal(true)}
              className="shadow-lg shadow-gold-500/20"
            >
              <FilePlus2 className="h-4 w-4" />
              Create New Form
            </Button>
            <Link
              href="/request-a-quote"
              target="_blank"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-4 text-xs font-bold text-white backdrop-blur-sm transition-colors hover:bg-white/15"
            >
              <ExternalLink className="h-3.5 w-3.5 text-sky-300" />
              Open Public Wizard
            </Link>
          </div>
        </div>

        {/* Studio Quick Stats */}
        <div className="relative mt-6 grid grid-cols-2 gap-3 border-t border-white/10 pt-5 sm:grid-cols-4">
          {[
            { label: 'Total Forms', value: stats.total, color: 'text-white' },
            {
              label: 'Published Live',
              value: stats.published,
              color: 'text-emerald-300',
            },
            { label: 'Drafts', value: stats.drafts, color: 'text-gold-300' },
            {
              label: 'NGN Calculators',
              value: stats.activePricing,
              color: 'text-sky-300',
            },
          ].map((s) => (
            <div
              key={s.label}
              className="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5"
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {s.label}
              </div>
              <div
                className={cn(
                  'mt-0.5 font-display text-xl font-extrabold tabular-nums',
                  s.color
                )}
              >
                {s.value}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* MAIN STUDIO SPLIT LAYOUT */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* LEFT SIDEBAR: TEMPLATE LIBRARY */}
        <div className="space-y-3 lg:col-span-4">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search forms by name or category..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-navy-900 placeholder:text-slate-400 focus:border-royal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-royal-500/20"
              />
            </div>

            <div className="mt-2.5 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 text-[11px] font-bold">
              {(
                [
                  { id: 'all', label: `All (${stats.total})` },
                  { id: 'published', label: `Live (${stats.published})` },
                  { id: 'draft', label: `Draft (${stats.drafts})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={cn(
                    'rounded-lg py-1.5 transition-all cursor-pointer',
                    statusFilter === tab.id
                      ? 'bg-white text-navy-900 shadow-2xs'
                      : 'text-slate-500 hover:text-navy-900'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            {filteredTemplates.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center">
                <p className="text-xs font-medium text-slate-500">
                  No forms match this filter.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() => setShowCreateModal(true)}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Create Form from Scratch
                </Button>
              </div>
            ) : (
              filteredTemplates.map((tpl) => {
                const active = tpl.id === selectedId;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => selectTemplate(tpl)}
                    className={cn(
                      'group relative w-full overflow-hidden rounded-2xl border p-4 text-left transition-all cursor-pointer',
                      active
                        ? 'border-royal-600 bg-gradient-to-br from-royal-50/90 via-white to-sky-50/30 shadow-md shadow-royal-900/10 ring-2 ring-royal-600/20'
                        : 'border-slate-200/90 bg-white hover:border-royal-300 hover:shadow-sm'
                    )}
                  >
                    <div
                      className={cn(
                        'absolute inset-y-0 left-0 w-1 transition-opacity',
                        active
                          ? 'bg-gradient-to-b from-royal-600 to-gold-500 opacity-100'
                          : 'opacity-0'
                      )}
                    />
                    <div className="flex items-start gap-3">
                      <div
                        className={cn(
                          'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors',
                          active
                            ? 'bg-gradient-to-br from-royal-600 to-navy-900 text-gold-300'
                            : 'bg-navy-900 text-gold-400 group-hover:bg-royal-700'
                        )}
                      >
                        <ServiceIcon name={tpl.icon} className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <span className="truncate font-display text-sm font-bold text-navy-900">
                            {tpl.name}
                          </span>
                          <Badge variant={tpl.is_active ? 'green' : 'gold'}>
                            {tpl.is_active ? 'Published' : 'Draft'}
                          </Badge>
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-slate-500">
                          {tpl.category_label}
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
                            {tpl.questions.length}{' '}
                            {tpl.questions.length === 1
                              ? 'question'
                              : 'questions'}
                          </span>
                          {tpl.pricing_rule?.is_enabled && (
                            <span className="rounded-md bg-amber-50 px-2 py-0.5 font-bold text-amber-700 ring-1 ring-amber-200/70">
                              NGN Estimate On
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT WORKSPACE: 4-TAB FORM BUILDER STUDIO */}
        {selected ? (
          <div className="space-y-5 lg:col-span-8">
            {/* Active Form Header + Publish Controls */}
            <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm">
              <div className="border-b border-slate-100 bg-gradient-to-r from-slate-50 via-white to-royal-50/40 p-5 sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-navy-900 to-royal-700 text-gold-400 shadow-md">
                      <ServiceIcon name={selected.icon} className="h-6 w-6" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={selected.is_active ? 'green' : 'gold'}>
                          {selected.is_active ? 'Published Live' : 'Draft Mode'}
                        </Badge>
                        <span className="font-mono text-[11px] text-slate-400">
                          /{selected.slug}
                        </span>
                      </div>
                      <h2 className="mt-1 font-display text-xl font-extrabold text-navy-900 sm:text-2xl">
                        {selected.name}
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {selected.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {selected.is_active && (
                      <Link
                        href={`/request-a-quote?template=${encodeURIComponent(selected.slug)}`}
                        target="_blank"
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-navy-900 hover:border-royal-300 hover:text-royal-700"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        View Live
                      </Link>
                    )}

                    <Button
                      type="button"
                      variant={selected.is_active ? 'outline' : 'primary'}
                      size="sm"
                      disabled={saving}
                      onClick={() => handleToggleTemplateActive(selected)}
                    >
                      <Globe className="h-3.5 w-3.5" />
                      {selected.is_active ? 'Unpublish (Draft)' : 'Publish Live'}
                    </Button>

                    <button
                      type="button"
                      onClick={() => handleDeleteTemplate(selected)}
                      aria-label={`Delete ${selected.name}`}
                      title="Delete form"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-red-200 bg-red-50/70 text-red-600 transition-colors hover:bg-red-600 hover:text-white cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Studio Navigation Tabs */}
                <div className="mt-5 flex flex-wrap gap-1.5 border-t border-slate-200/70 pt-4">
                  {(
                    [
                      {
                        id: 'questions',
                        label: `Questions (${selected.questions.length})`,
                        icon: ClipboardList,
                      },
                      {
                        id: 'pricing',
                        label: 'NGN Pricing Engine',
                        icon: Calculator,
                      },
                      {
                        id: 'settings',
                        label: 'Form Settings',
                        icon: Settings2,
                      },
                      {
                        id: 'preview',
                        label: 'Live Preview',
                        icon: Eye,
                      },
                    ] as const
                  ).map((tab) => {
                    const Icon = tab.icon;
                    const isCurrent = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all cursor-pointer',
                          isCurrent
                            ? 'bg-navy-900 text-white shadow-sm'
                            : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100 hover:text-navy-900'
                        )}
                      >
                        <Icon
                          className={cn(
                            'h-3.5 w-3.5',
                            isCurrent ? 'text-gold-400' : 'text-slate-400'
                          )}
                        />
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-5 sm:p-6">
                {/* TAB 1: QUESTIONS BUILDER */}
                {activeTab === 'questions' && (
                  <div className="space-y-6">
                    <div>
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Configured Questions ({selected.questions.length})
                        </h3>
                        <span className="text-[11px] text-slate-400">
                          Use arrows to reorder · changes publish immediately
                        </span>
                      </div>

                      {selected.questions.length === 0 ? (
                        <div className="mt-3 rounded-2xl border border-dashed border-royal-200 bg-royal-50/40 p-6 text-center">
                          <ClipboardList className="mx-auto h-7 w-7 text-royal-500" />
                          <p className="mt-2 text-sm font-bold text-navy-900">
                            Start building your form below
                          </p>
                          <p className="mt-1 text-xs text-slate-600">
                            Add custom text fields, dropdowns, radio choices,
                            checkboxes, quantity numbers, dates, or file uploads
                            using the Question Composer below.
                          </p>
                        </div>
                      ) : (
                        <div className="mt-3 space-y-2.5">
                          {selected.questions.map((q, idx) => {
                            const isEditing = editingQuestionId === q.id;
                            const typeInfo = FIELD_TYPE_META.find(
                              (f) => f.type === q.field_type
                            );

                            if (isEditing) {
                              return (
                                <div
                                  key={q.id}
                                  className="space-y-3 rounded-2xl border-2 border-royal-500 bg-royal-50/40 p-4"
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold uppercase tracking-wider text-royal-700">
                                      Editing Question #{idx + 1}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setEditingQuestionId(null)}
                                      className="rounded-lg p-1 text-slate-500 hover:bg-slate-200 cursor-pointer"
                                    >
                                      <X className="h-4 w-4" />
                                    </button>
                                  </div>

                                  <div className="grid gap-3 sm:grid-cols-2">
                                    <div>
                                      <label className="block text-[11px] font-semibold text-slate-700">
                                        Question Label
                                      </label>
                                      <input
                                        type="text"
                                        value={editQLabel}
                                        onChange={(e) =>
                                          setEditQLabel(e.target.value)
                                        }
                                        className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[11px] font-semibold text-slate-700">
                                        Field Type
                                      </label>
                                      <select
                                        value={editQType}
                                        onChange={(e) =>
                                          setEditQType(
                                            e.target
                                              .value as QuotationQuestionType
                                          )
                                        }
                                        className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                                      >
                                        {FIELD_TYPE_META.map((ft) => (
                                          <option key={ft.type} value={ft.type}>
                                            {ft.label} ({ft.type})
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  </div>

                                  <div className="grid gap-3 sm:grid-cols-2">
                                    <input
                                      type="text"
                                      value={editQPlaceholder}
                                      onChange={(e) =>
                                        setEditQPlaceholder(e.target.value)
                                      }
                                      placeholder="Placeholder text (optional)"
                                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                                    />
                                    <input
                                      type="text"
                                      value={editQHelpText}
                                      onChange={(e) =>
                                        setEditQHelpText(e.target.value)
                                      }
                                      placeholder="Helper tip under label (optional)"
                                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                                    />
                                  </div>

                                  {['select', 'radio', 'checkbox'].includes(
                                    editQType
                                  ) && (
                                    <textarea
                                      rows={3}
                                      value={editQOptionsText}
                                      onChange={(e) =>
                                        setEditQOptionsText(e.target.value)
                                      }
                                      placeholder="Options (one per line)"
                                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                                    />
                                  )}

                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                                      <input
                                        type="checkbox"
                                        checked={editQRequired}
                                        onChange={(e) =>
                                          setEditQRequired(e.target.checked)
                                        }
                                        className="h-4 w-4 accent-royal-600"
                                      />
                                      Required field
                                    </label>
                                    <div className="flex gap-2">
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() =>
                                          setEditingQuestionId(null)
                                        }
                                      >
                                        Cancel
                                      </Button>
                                      <Button
                                        type="button"
                                        variant="primary"
                                        size="sm"
                                        disabled={saving}
                                        onClick={() =>
                                          handleSaveEditQuestion(q.id)
                                        }
                                      >
                                        <Check className="h-3.5 w-3.5" />
                                        Save Changes
                                      </Button>
                                    </div>
                                  </div>
                                </div>
                              );
                            }

                            return (
                              <div
                                key={q.id}
                                className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-slate-50/70 px-4 py-3.5 transition-all hover:border-royal-200 hover:bg-white hover:shadow-xs"
                              >
                                <div className="flex items-start gap-3 min-w-0">
                                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-[11px] font-bold text-gold-300">
                                    {idx + 1}
                                  </span>
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-semibold text-sm text-navy-900">
                                        {q.label}
                                      </span>
                                      {q.is_required && (
                                        <span className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-red-600">
                                          Required
                                        </span>
                                      )}
                                      <Badge variant="royal">
                                        {typeInfo?.label || q.field_type}
                                      </Badge>
                                    </div>
                                    <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-500">
                                      <span>key: {q.field_key}</span>
                                      {q.options.length > 0 && (
                                        <span>
                                          &middot; {q.options.length} options (
                                          {q.options
                                            .slice(0, 3)
                                            .map((o) => o.label)
                                            .join(', ')}
                                          {q.options.length > 3 ? '…' : ''})
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex shrink-0 items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => handleMoveQuestion(idx, -1)}
                                    aria-label="Move up"
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-navy-900 disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={
                                      idx === selected.questions.length - 1
                                    }
                                    onClick={() => handleMoveQuestion(idx, 1)}
                                    aria-label="Move down"
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-navy-900 disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => startEditQuestion(q)}
                                    aria-label="Edit question"
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-royal-50 hover:text-royal-600 cursor-pointer"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteQuestion(q.id)}
                                    aria-label="Delete question"
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* ADD NEW QUESTION STUDIO COMPOSER */}
                    <form
                      onSubmit={handleAddQuestion}
                      className="space-y-4 rounded-2xl border-2 border-dashed border-royal-200 bg-gradient-to-br from-royal-50/40 via-white to-slate-50 p-5"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-navy-900">
                          <Plus className="h-4 w-4 text-royal-600" />
                          Add New Question Field
                        </div>
                        <span className="text-[11px] text-slate-500">
                          Choose field type, label &amp; options
                        </span>
                      </div>

                      {/* Visual Field Type Picker */}
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {FIELD_TYPE_META.map((ft) => {
                          const active = qType === ft.type;
                          return (
                            <button
                              key={ft.type}
                              type="button"
                              onClick={() => setQType(ft.type)}
                              className={cn(
                                'rounded-xl border px-3 py-2 text-left transition-all cursor-pointer',
                                active
                                  ? 'border-royal-600 bg-royal-600 text-white shadow-sm'
                                  : 'border-slate-200 bg-white text-slate-700 hover:border-royal-300'
                              )}
                            >
                              <div className="text-xs font-bold">{ft.label}</div>
                              <div
                                className={cn(
                                  'text-[10px]',
                                  active ? 'text-royal-100' : 'text-slate-400'
                                )}
                              >
                                {ft.hint}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700">
                            Question Label <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            value={qLabel}
                            onChange={(e) => {
                              setQLabel(e.target.value);
                              if (!qKey) {
                                setQKey(
                                  slugify(e.target.value).replace(/-/g, '_')
                                );
                              }
                            }}
                            placeholder="e.g. How many shirts do you need?"
                            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700">
                            Field Key (used by pricing calculator)
                          </label>
                          <input
                            type="text"
                            value={qKey}
                            onChange={(e) =>
                              setQKey(
                                e.target.value
                                  .toLowerCase()
                                  .replace(/[^a-z0-9_]/g, '')
                              )
                            }
                            placeholder="e.g. quantity"
                            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
                          />
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <input
                          type="text"
                          value={qPlaceholder}
                          onChange={(e) => setQPlaceholder(e.target.value)}
                          placeholder="Placeholder example (optional)"
                          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs focus:border-royal-600 focus:outline-none"
                        />
                        <input
                          type="text"
                          value={qHelpText}
                          onChange={(e) => setQHelpText(e.target.value)}
                          placeholder="Short helper hint for customer (optional)"
                          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs focus:border-royal-600 focus:outline-none"
                        />
                      </div>

                      {['select', 'radio', 'checkbox'].includes(qType) && (
                        <div>
                          <label className="block text-xs font-semibold text-slate-700">
                            Choice Options (enter one option per line){' '}
                            <span className="text-red-500">*</span>
                          </label>
                          <textarea
                            rows={4}
                            value={qOptionsText}
                            onChange={(e) => setQOptionsText(e.target.value)}
                            placeholder={
                              'Standard Package\nPremium Package\nExpress 24-Hour Turnaround'
                            }
                            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
                          />
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={qRequired}
                            onChange={(e) => setQRequired(e.target.checked)}
                            className="h-4 w-4 accent-royal-600"
                          />
                          Require customer to answer this question
                        </label>
                        <Button
                          type="submit"
                          variant="primary"
                          size="md"
                          disabled={saving}
                        >
                          {saving ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Plus className="h-4 w-4" />
                          )}
                          Add Question to Form
                        </Button>
                      </div>
                    </form>
                  </div>
                )}

                {/* TAB 2: NGN PRICING CALCULATOR ENGINE */}
                {activeTab === 'pricing' && pricingDraft && (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-royal-200 bg-royal-50/60 p-4">
                      <div>
                        <div className="font-display text-sm font-bold text-navy-900">
                          Show Automated NGN Estimate on Public Wizard
                        </div>
                        <p className="mt-0.5 text-xs text-slate-600">
                          When enabled, customers see an indicative NGN estimate
                          range as they answer questions. Official quotes still
                          require admin approval.
                        </p>
                      </div>
                      <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-navy-900 shadow-2xs ring-1 ring-slate-200">
                        <input
                          type="checkbox"
                          checked={pricingDraft.is_enabled}
                          onChange={(e) =>
                            setPricingDraft((p) =>
                              p ? { ...p, is_enabled: e.target.checked } : p
                            )
                          }
                          className="h-4 w-4 accent-royal-600"
                        />
                        {pricingDraft.is_enabled ? 'Enabled' : 'Disabled'}
                      </label>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Base Price (NGN)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={pricingDraft.base_price}
                          onChange={(e) =>
                            setPricingDraft((p) =>
                              p
                                ? { ...p, base_price: Number(e.target.value) }
                                : p
                            )
                          }
                          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Minimum Charge (NGN)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={pricingDraft.minimum_charge}
                          onChange={(e) =>
                            setPricingDraft((p) =>
                              p
                                ? {
                                    ...p,
                                    minimum_charge: Number(e.target.value),
                                  }
                                : p
                            )
                          }
                          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Quantity Field Key
                        </label>
                        {numberQuestions.length > 0 ? (
                          <select
                            value={pricingDraft.quantity_field_key || ''}
                            onChange={(e) =>
                              setPricingDraft((p) =>
                                p
                                  ? { ...p, quantity_field_key: e.target.value }
                                  : p
                              )
                            }
                            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-mono text-sm"
                          >
                            <option value="">None (Flat rate)</option>
                            {numberQuestions.map((nq) => (
                              <option key={nq.id} value={nq.field_key}>
                                {nq.field_key} ({nq.label})
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={pricingDraft.quantity_field_key || ''}
                            onChange={(e) =>
                              setPricingDraft((p) =>
                                p
                                  ? { ...p, quantity_field_key: e.target.value }
                                  : p
                              )
                            }
                            placeholder="Add a Number field first"
                            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono text-sm"
                          />
                        )}
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Price Per Unit (NGN)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={pricingDraft.unit_price}
                          onChange={(e) =>
                            setPricingDraft((p) =>
                              p
                                ? { ...p, unit_price: Number(e.target.value) }
                                : p
                            )
                          }
                          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono text-sm"
                        />
                      </div>
                    </div>

                    {/* Visual Option Price Modifiers */}
                    {choiceQuestions.length > 0 && (
                      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wider text-navy-900">
                            Option Add-On Pricing (NGN)
                          </h4>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            Optionally add extra NGN cost when a customer selects
                            specific choices below (leave 0 for no extra charge).
                          </p>
                        </div>

                        <div className="space-y-4">
                          {choiceQuestions.map((cq) => (
                            <div key={cq.id}>
                              <div className="text-xs font-bold text-slate-700">
                                {cq.label}
                              </div>
                              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                                {cq.options.map((opt) => (
                                  <div
                                    key={opt.value}
                                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2"
                                  >
                                    <span className="truncate text-xs font-medium text-navy-900">
                                      {opt.label}
                                    </span>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <span className="text-[11px] text-slate-400">
                                        +₦
                                      </span>
                                      <input
                                        type="number"
                                        min={0}
                                        value={
                                          pricingDraft.option_modifiers?.[
                                            cq.field_key
                                          ]?.[opt.value] ?? ''
                                        }
                                        onChange={(e) =>
                                          updateOptionModifier(
                                            cq.field_key,
                                            opt.value,
                                            e.target.value
                                          )
                                        }
                                        placeholder="0"
                                        className="w-24 rounded-lg border border-slate-200 px-2 py-1 text-right font-mono text-xs"
                                      />
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Estimate Disclaimer / Formula Notes
                      </label>
                      <textarea
                        rows={2}
                        value={pricingDraft.formula_notes || ''}
                        onChange={(e) =>
                          setPricingDraft((p) =>
                            p ? { ...p, formula_notes: e.target.value } : p
                          )
                        }
                        placeholder="e.g. Indicative estimate based on standard materials. Final NGN quote confirmed after artwork inspection."
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs"
                      />
                    </div>

                    <div className="flex justify-end border-t border-slate-100 pt-4">
                      <Button
                        type="button"
                        variant="primary"
                        size="md"
                        disabled={saving}
                        onClick={handleSavePricingRule}
                      >
                        {saving ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Save className="h-4 w-4" />
                        )}
                        Save Pricing Rules
                      </Button>
                    </div>
                  </div>
                )}

                {/* TAB 3: FORM SETTINGS & METADATA */}
                {activeTab === 'settings' && settingsDraft && (
                  <form onSubmit={handleSaveSettings} className="space-y-5">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Form / Service Name{' '}
                          <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={settingsDraft.name}
                          onChange={(e) =>
                            setSettingsDraft((p) =>
                              p ? { ...p, name: e.target.value } : p
                            )
                          }
                          className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          URL Slug
                        </label>
                        <input
                          type="text"
                          value={settingsDraft.slug}
                          onChange={(e) =>
                            setSettingsDraft((p) =>
                              p ? { ...p, slug: e.target.value } : p
                            )
                          }
                          className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Category Label
                        </label>
                        <input
                          type="text"
                          list="juplex-category-presets"
                          value={settingsDraft.category_label}
                          onChange={(e) =>
                            setSettingsDraft((p) =>
                              p ? { ...p, category_label: e.target.value } : p
                            )
                          }
                          className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                        />
                        <datalist id="juplex-category-presets">
                          {PRESET_CATEGORIES.map((c) => (
                            <option key={c} value={c} />
                          ))}
                        </datalist>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Linked Public Service
                        </label>
                        <select
                          value={settingsDraft.service_id}
                          onChange={(e) =>
                            setSettingsDraft((p) =>
                              p ? { ...p, service_id: e.target.value } : p
                            )
                          }
                          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
                        >
                          <option value="">None / General</option>
                          {services.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.title}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Display Order
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={settingsDraft.display_order}
                          onChange={(e) =>
                            setSettingsDraft((p) =>
                              p
                                ? {
                                    ...p,
                                    display_order: Number(e.target.value),
                                  }
                                : p
                            )
                          }
                          className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Short Description (shown on Step 1 card)
                      </label>
                      <textarea
                        rows={2}
                        value={settingsDraft.description}
                        onChange={(e) =>
                          setSettingsDraft((p) =>
                            p ? { ...p, description: e.target.value } : p
                          )
                        }
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Form Icon
                      </label>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {AVAILABLE_SERVICE_ICONS.map((iconName) => {
                          const picked = settingsDraft.icon === iconName;
                          return (
                            <button
                              key={iconName}
                              type="button"
                              onClick={() =>
                                setSettingsDraft((p) =>
                                  p ? { ...p, icon: iconName } : p
                                )
                              }
                              title={iconName}
                              className={cn(
                                'flex h-10 w-10 items-center justify-center rounded-xl border transition-all cursor-pointer',
                                picked
                                  ? 'border-royal-600 bg-navy-900 text-gold-400 ring-2 ring-royal-500/30'
                                  : 'border-slate-200 bg-white text-slate-600 hover:border-royal-300'
                              )}
                            >
                              <ServiceIcon name={iconName} className="h-4 w-4" />
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex justify-end border-t border-slate-100 pt-4">
                      <Button
                        type="submit"
                        variant="primary"
                        size="md"
                        disabled={saving}
                      >
                        {saving ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Save className="h-4 w-4" />
                        )}
                        Save Form Settings
                      </Button>
                    </div>
                  </form>
                )}

                {/* TAB 4: LIVE INTERACTIVE CUSTOMER PREVIEW */}
                {activeTab === 'preview' && (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 px-4 py-3 text-xs text-slate-200">
                      <span className="inline-flex items-center gap-2 font-semibold">
                        <Eye className="h-4 w-4 text-gold-400" />
                        Interactive Customer Sandbox — test inputs &amp; live NGN
                        estimate
                      </span>
                      {!selected.is_active && (
                        <Button
                          type="button"
                          variant="gold"
                          size="sm"
                          onClick={() => handleToggleTemplateActive(selected)}
                        >
                          Publish Live Now
                        </Button>
                      )}
                    </div>

                    {previewEstimate && (
                      <div className="rounded-2xl bg-gradient-to-r from-navy-950 to-royal-900 p-4 text-white">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-gold-400">
                          Live Preview NGN Estimate
                        </div>
                        <div className="mt-1 font-mono text-2xl font-extrabold">
                          {formatNGN(previewEstimate.minEstimate)} –{' '}
                          {formatNGN(previewEstimate.maxEstimate)}
                        </div>
                      </div>
                    )}

                    <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-5">
                      {selected.questions.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          No questions added yet. Switch to the Questions tab to
                          add fields.
                        </p>
                      ) : (
                        selected.questions.map((q) => (
                          <div key={q.id}>
                            <label className="block text-sm font-semibold text-navy-900">
                              {q.label}{' '}
                              {q.is_required && (
                                <span className="text-red-500">*</span>
                              )}
                            </label>
                            {q.help_text && (
                              <p className="text-xs text-slate-500">
                                {q.help_text}
                              </p>
                            )}
                            {q.field_type === 'text' && (
                              <input
                                type="text"
                                placeholder={q.placeholder || 'Type answer...'}
                                value={String(previewAnswers[q.field_key] ?? '')}
                                onChange={(e) =>
                                  setPreviewAnswers((p) => ({
                                    ...p,
                                    [q.field_key]: e.target.value,
                                  }))
                                }
                                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                              />
                            )}
                            {q.field_type === 'textarea' && (
                              <textarea
                                rows={2}
                                placeholder={q.placeholder || 'Type details...'}
                                value={String(previewAnswers[q.field_key] ?? '')}
                                onChange={(e) =>
                                  setPreviewAnswers((p) => ({
                                    ...p,
                                    [q.field_key]: e.target.value,
                                  }))
                                }
                                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                              />
                            )}
                            {q.field_type === 'number' && (
                              <input
                                type="number"
                                min={1}
                                placeholder={q.placeholder || '1'}
                                value={String(previewAnswers[q.field_key] ?? '')}
                                onChange={(e) =>
                                  setPreviewAnswers((p) => ({
                                    ...p,
                                    [q.field_key]: e.target.value,
                                  }))
                                }
                                className="mt-1.5 w-full max-w-xs rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm"
                              />
                            )}
                            {q.field_type === 'date' && (
                              <input
                                type="date"
                                value={String(previewAnswers[q.field_key] ?? '')}
                                onChange={(e) =>
                                  setPreviewAnswers((p) => ({
                                    ...p,
                                    [q.field_key]: e.target.value,
                                  }))
                                }
                                className="mt-1.5 w-full max-w-xs rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                              />
                            )}
                            {q.field_type === 'select' && (
                              <select
                                value={String(previewAnswers[q.field_key] ?? '')}
                                onChange={(e) =>
                                  setPreviewAnswers((p) => ({
                                    ...p,
                                    [q.field_key]: e.target.value,
                                  }))
                                }
                                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                              >
                                <option value="">Select an option...</option>
                                {q.options.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            )}
                            {q.field_type === 'radio' && (
                              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                                {q.options.map((opt) => {
                                  const checked =
                                    previewAnswers[q.field_key] === opt.value;
                                  return (
                                    <label
                                      key={opt.value}
                                      className={cn(
                                        'flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium',
                                        checked
                                          ? 'border-royal-600 bg-royal-50 text-navy-900'
                                          : 'border-slate-200 bg-white'
                                      )}
                                    >
                                      <input
                                        type="radio"
                                        name={`preview-${q.field_key}`}
                                        checked={checked}
                                        onChange={() =>
                                          setPreviewAnswers((p) => ({
                                            ...p,
                                            [q.field_key]: opt.value,
                                          }))
                                        }
                                        className="accent-royal-600"
                                      />
                                      {opt.label}
                                    </label>
                                  );
                                })}
                              </div>
                            )}
                            {q.field_type === 'checkbox' && (
                              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                                {q.options.map((opt) => {
                                  const arr = Array.isArray(
                                    previewAnswers[q.field_key]
                                  )
                                    ? (previewAnswers[q.field_key] as string[])
                                    : [];
                                  const checked = arr.includes(opt.value);
                                  return (
                                    <label
                                      key={opt.value}
                                      className={cn(
                                        'flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium',
                                        checked
                                          ? 'border-royal-600 bg-royal-50 text-navy-900'
                                          : 'border-slate-200 bg-white'
                                      )}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() => {
                                          const next = checked
                                            ? arr.filter((v) => v !== opt.value)
                                            : [...arr, opt.value];
                                          setPreviewAnswers((p) => ({
                                            ...p,
                                            [q.field_key]: next,
                                          }));
                                        }}
                                        className="accent-royal-600"
                                      />
                                      {opt.label}
                                    </label>
                                  );
                                })}
                              </div>
                            )}
                            {q.field_type === 'file' && (
                              <div className="mt-1.5 rounded-xl border border-dashed border-slate-300 bg-white p-3 text-center text-xs text-slate-400">
                                Customer file upload dropzone (PDF, Images, DOCX,
                                ZIP · max 10 MB)
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center lg:col-span-8">
            <Layers className="mx-auto h-10 w-10 text-royal-500" />
            <h2 className="mt-3 font-display text-lg font-bold text-navy-900">
              No Quotation Form Selected
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Create your first quotation form from scratch to start collecting
              tailored customer project briefs.
            </p>
            <Button
              type="button"
              variant="primary"
              size="md"
              className="mt-5"
              onClick={() => setShowCreateModal(true)}
            >
              <FilePlus2 className="h-4 w-4" />
              Create New Quotation Form
            </Button>
          </div>
        )}
      </div>

      {/* CREATE NEW QUOTATION FORM FROM SCRATCH MODAL */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Create New Quotation Form"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-navy-950 to-royal-900 px-6 py-5 text-white">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-gold-400">
                  Build From Scratch
                </div>
                <h2 className="mt-0.5 font-display text-xl font-extrabold">
                  Create New Quotation Form
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-xl p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTemplate} className="space-y-4 p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Form / Service Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => {
                      setNewName(e.target.value);
                      setNewSlug(slugify(e.target.value));
                    }}
                    placeholder="e.g. CCTV & Networking Setup"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    URL Slug
                  </label>
                  <input
                    type="text"
                    value={newSlug}
                    onChange={(e) => setNewSlug(slugify(e.target.value))}
                    placeholder="cctv-networking-setup"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm focus:border-royal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Category
                  </label>
                  <input
                    type="text"
                    list="juplex-new-category-presets"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                  <datalist id="juplex-new-category-presets">
                    {PRESET_CATEGORIES.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Link to Public Service (Optional)
                  </label>
                  <select
                    value={newServiceId}
                    onChange={(e) => setNewServiceId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
                  >
                    <option value="">Standalone Form</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Short Description
                </label>
                <textarea
                  rows={2}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Briefly describe what customers can request with this quotation form..."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-royal-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Choose Icon
                </label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {AVAILABLE_SERVICE_ICONS.map((iconName) => {
                    const picked = newIcon === iconName;
                    return (
                      <button
                        key={iconName}
                        type="button"
                        onClick={() => setNewIcon(iconName)}
                        title={iconName}
                        className={cn(
                          'flex h-10 w-10 items-center justify-center rounded-xl border transition-all cursor-pointer',
                          picked
                            ? 'border-royal-600 bg-navy-900 text-gold-400 ring-2 ring-royal-500/30'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-royal-300'
                        )}
                      >
                        <ServiceIcon name={iconName} className="h-4 w-4" />
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                <input
                  type="checkbox"
                  checked={newPublishNow}
                  onChange={(e) => setNewPublishNow(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-royal-600"
                />
                <div className="text-xs">
                  <div className="font-bold text-navy-900">
                    Publish immediately to public Quotation Wizard
                  </div>
                  <div className="text-slate-500">
                    Leave unchecked to create as a Draft while you add questions
                    and test in Live Preview.
                  </div>
                </div>
              </label>

              <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={saving}>
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  {newPublishNow ? 'Create & Publish' : 'Create Draft Form'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
