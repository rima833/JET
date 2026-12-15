'use client';

import { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  Eye,
  EyeOff,
  FolderPlus,
  Loader2,
  Pencil,
  Plus,
  Save,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { AVAILABLE_SERVICE_ICONS } from '@/components/brand/ServiceIcon';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonVariants } from '@/components/ui/Button';
import { slugify } from '@/lib/utils';
import {
  SERVICE_CATEGORIES,
  type Service,
  type ServiceCategory,
  type ServiceCategoryRecord,
  type ServiceFaq,
  type ServiceProcessStep,
  type UserRole,
} from '@/types/database';

interface ServiceDraft {
  id?: string;
  title: string;
  slug: string;
  category: ServiceCategory;
  category_id: string;
  short_description: string;
  full_description: string;
  image_url: string;
  gallery: string[];
  icon: string;
  featuresText: string;
  benefitsText: string;
  useCasesText: string;
  processText: string;
  faqsText: string;
  keywordsText: string;
  synonymsText: string;
  is_featured: boolean;
  is_published: boolean;
  display_order: number;
  seo_title: string;
  seo_description: string;
}

const EMPTY_DRAFT: ServiceDraft = {
  title: '',
  slug: '',
  category: 'Technology & IT Services',
  category_id: '',
  short_description: '',
  full_description: '',
  image_url: '',
  gallery: [],
  icon: 'Cpu',
  featuresText: '',
  benefitsText: '',
  useCasesText: '',
  processText: '',
  faqsText: '',
  keywordsText: '',
  synonymsText: '',
  is_featured: false,
  is_published: true,
  display_order: 0,
  seo_title: '',
  seo_description: '',
};

function linesToArray(value: string): string[] {
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

function csvToArray(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function parsePipeProcess(value: string): ServiceProcessStep[] {
  return linesToArray(value).map((line) => {
    const [title, ...rest] = line.split('|');
    return {
      title: (title || '').trim(),
      description: rest.join('|').trim(),
    };
  });
}

function parsePipeFaqs(value: string): ServiceFaq[] {
  return linesToArray(value)
    .map((line) => {
      const [question, ...rest] = line.split('|');
      return {
        question: (question || '').trim(),
        answer: rest.join('|').trim(),
      };
    })
    .filter((f) => f.question && f.answer);
}

export function ServicesManager({
  initialServices,
  initialCategories,
  userRole,
}: {
  initialServices: Service[];
  initialCategories: ServiceCategoryRecord[];
  userRole: UserRole;
}) {
  const [services, setServices] = useState<Service[]>(initialServices);
  const [categories, setCategories] =
    useState<ServiceCategoryRecord[]>(initialCategories);
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState<ServiceDraft>(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Category creation state
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [addingCat, setAddingCat] = useState(false);

  const revalidatePublic = async () => {
    await fetch('/api/admin/revalidate', { method: 'POST' }).catch(() => {});
  };

  const openCreate = () => {
    setDraft({
      ...EMPTY_DRAFT,
      category_id: categories[0]?.id || '',
      display_order: services.length + 1,
    });
    setModalOpen(true);
  };

  const openEdit = (service: Service) => {
    setDraft({
      id: service.id,
      title: service.title,
      slug: service.slug,
      category: service.category,
      category_id: service.category_id || '',
      short_description: service.short_description,
      full_description: service.full_description,
      image_url: service.image_url || '',
      gallery: service.gallery || [],
      icon: service.icon || 'Cpu',
      featuresText: service.features.join('\n'),
      benefitsText: service.benefits.join('\n'),
      useCasesText: service.use_cases.join('\n'),
      processText: (service.process_steps || [])
        .map((p) => `${p.title} | ${p.description}`)
        .join('\n'),
      faqsText: (service.faqs || [])
        .map((f) => `${f.question} | ${f.answer}`)
        .join('\n'),
      keywordsText: (service.keywords || []).join(', '),
      synonymsText: (service.synonyms || []).join(', '),
      is_featured: service.is_featured,
      is_published: service.is_published,
      display_order: service.display_order,
      seo_title: service.seo_title || '',
      seo_description: service.seo_description || '',
    });
    setModalOpen(true);
  };

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    toGallery = false
  ) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('bucket', 'service-images');
        const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Upload failed.');
        uploadedUrls.push(data.url);
      }

      if (toGallery) {
        setDraft((prev) => ({
          ...prev,
          gallery: [...prev.gallery, ...uploadedUrls],
        }));
        toast.success(`Added ${uploadedUrls.length} gallery image(s).`);
      } else {
        setDraft((prev) => ({ ...prev, image_url: uploadedUrls[0] || prev.image_url }));
        toast.success('Service hero image uploaded.');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setAddingCat(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('service_categories')
        .insert({
          name: newCatName.trim(),
          slug: slugify(newCatName),
          short_description: newCatDesc.trim(),
          display_order: categories.length + 1,
          is_published: true,
        })
        .select('*')
        .single();
      if (error) throw error;
      setCategories((prev) => [...prev, data as ServiceCategoryRecord]);
      setNewCatName('');
      setNewCatDesc('');
      await revalidatePublic();
      toast.success('Service category created.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to add category.');
    } finally {
      setAddingCat(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const finalSlug = slugify(draft.slug || draft.title);
      if (!finalSlug) throw new Error('Please provide a valid title and slug.');

      const payload = {
        title: draft.title.trim(),
        slug: finalSlug,
        category: draft.category,
        category_id: draft.category_id || null,
        short_description: draft.short_description.trim(),
        full_description: draft.full_description.trim(),
        image_url: draft.image_url.trim() || null,
        gallery: draft.gallery,
        icon: draft.icon,
        features: linesToArray(draft.featuresText),
        benefits: linesToArray(draft.benefitsText),
        use_cases: linesToArray(draft.useCasesText),
        process_steps: parsePipeProcess(draft.processText),
        faqs: parsePipeFaqs(draft.faqsText),
        keywords: csvToArray(draft.keywordsText),
        synonyms: csvToArray(draft.synonymsText),
        is_featured: draft.is_featured,
        is_published: draft.is_published,
        display_order: Number(draft.display_order) || 0,
        seo_title: draft.seo_title.trim() || null,
        seo_description: draft.seo_description.trim() || null,
      };

      const supabase = createClient();
      if (draft.id) {
        const { data, error } = await supabase
          .from('services')
          .update(payload)
          .eq('id', draft.id)
          .select('*')
          .single();
        if (error) throw error;
        setServices((prev) =>
          prev
            .map((s) => (s.id === draft.id ? (data as Service) : s))
            .sort((a, b) => a.display_order - b.display_order)
        );
        toast.success('Service updated.');
      } else {
        const { data, error } = await supabase
          .from('services')
          .insert(payload)
          .select('*')
          .single();
        if (error) throw error;
        setServices((prev) =>
          [...prev, data as Service].sort(
            (a, b) => a.display_order - b.display_order
          )
        );
        toast.success('Service created.');
      }

      await revalidatePublic();
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save service.');
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (service: Service) => {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('services')
        .update({ is_published: !service.is_published })
        .eq('id', service.id)
        .select('*')
        .single();
      if (error) throw error;
      setServices((prev) =>
        prev.map((s) => (s.id === service.id ? (data as Service) : s))
      );
      await revalidatePublic();
      toast.success(
        service.is_published ? 'Service unpublished.' : 'Service published.'
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleDelete = async (service: Service) => {
    if (userRole !== 'admin') {
      toast.error('Only administrators can delete services.');
      return;
    }
    if (!window.confirm(`Delete service "${service.title}" permanently?`)) {
      return;
    }
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('services')
        .delete()
        .eq('id', service.id);
      if (error) throw error;
      setServices((prev) => prev.filter((s) => s.id !== service.id));
      await revalidatePublic();
      toast.success('Service deleted.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-navy-900">
            Services &amp; Explorer Management
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage service categories, dynamic service pages, FAQs, galleries,
            and Smart Service Finder keywords &amp; synonyms.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {userRole === 'admin' && (
            <Link
              href="/admin/quotation-builder"
              className={buttonVariants({ variant: 'outline', size: 'sm' })}
            >
              <SlidersHorizontal className="h-4 w-4" />
              Quotation Forms &amp; Pricing
            </Link>
          )}
          <Button type="button" variant="primary" size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add Service
          </Button>
        </div>
      </div>

      {/* Service Categories Quick Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-navy-900">
            Service Explorer Categories ({categories.length})
          </h2>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {categories.map((cat) => (
            <Badge key={cat.id} variant="royal">
              {cat.name}
            </Badge>
          ))}
        </div>
        <form
          onSubmit={handleCreateCategory}
          className="mt-4 grid gap-2 sm:grid-cols-3"
        >
          <input
            type="text"
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            placeholder="New category name"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
          <input
            type="text"
            value={newCatDesc}
            onChange={(e) => setNewCatDesc(e.target.value)}
            placeholder="Short description"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
          <Button
            type="submit"
            variant="outline"
            size="sm"
            disabled={addingCat || !newCatName.trim()}
          >
            <FolderPlus className="h-3.5 w-3.5" />
            Add Category
          </Button>
        </form>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Order</th>
                <th className="px-5 py-3.5">Service</th>
                <th className="px-5 py-3.5">Category</th>
                <th className="px-5 py-3.5">Search Tags</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {services.map((service) => (
                <tr key={service.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-4 font-mono text-xs text-slate-600">
                    #{service.display_order}
                  </td>
                  <td className="px-5 py-4">
                    <div className="font-semibold text-navy-900">
                      {service.title}
                    </div>
                    <div className="font-mono text-xs text-slate-400">
                      /services/{service.slug}
                    </div>
                  </td>
                  <td className="px-5 py-4 text-xs text-slate-700">
                    {service.category}
                  </td>
                  <td className="px-5 py-4 text-xs text-slate-500">
                    {(service.keywords?.length || 0) +
                      (service.synonyms?.length || 0)}{' '}
                    tags &middot; {service.faqs?.length || 0} FAQs
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant={service.is_published ? 'green' : 'slate'}>
                        {service.is_published ? 'Published' : 'Draft'}
                      </Badge>
                      {service.is_featured && (
                        <Badge variant="gold">Featured</Badge>
                      )}
                    </div>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => togglePublish(service)}
                        title={service.is_published ? 'Unpublish' : 'Publish'}
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-navy-900 cursor-pointer"
                      >
                        {service.is_published ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(service)}
                        title="Edit"
                        className="rounded-lg p-2 text-slate-500 hover:bg-royal-50 hover:text-royal-600 cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      {userRole === 'admin' && (
                        <button
                          type="button"
                          onClick={() => handleDelete(service)}
                          title="Delete"
                          className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSave}
            className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="font-display text-xl font-bold text-navy-900">
                {draft.id ? 'Edit Service' : 'Create New Service'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Service Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={draft.title}
                    onChange={(e) => {
                      const title = e.target.value;
                      setDraft((prev) => ({
                        ...prev,
                        title,
                        slug: prev.id ? prev.slug : slugify(title),
                      }));
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    URL Slug *
                  </label>
                  <input
                    type="text"
                    required
                    value={draft.slug}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        slug: slugify(e.target.value),
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Division *
                  </label>
                  <select
                    value={draft.category}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        category: e.target.value as ServiceCategory,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  >
                    {SERVICE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Explorer Category
                  </label>
                  <select
                    value={draft.category_id}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, category_id: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  >
                    <option value="">Auto</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Icon
                  </label>
                  <select
                    value={draft.icon}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, icon: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  >
                    {AVAILABLE_SERVICE_ICONS.map((icon) => (
                      <option key={icon} value={icon}>
                        {icon}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Order
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={draft.display_order}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        display_order: Number(e.target.value),
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Short Description *
                </label>
                <textarea
                  required
                  rows={2}
                  value={draft.short_description}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      short_description: e.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Full Description *
                </label>
                <textarea
                  required
                  rows={3}
                  value={draft.full_description}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      full_description: e.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              {/* Hero Image + Gallery */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Hero Image URL
                  </label>
                  <div className="mt-1 flex gap-2">
                    <input
                      type="text"
                      value={draft.image_url}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, image_url: e.target.value }))
                      }
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                      {uploading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      Upload
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleImageUpload(e, false)}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Service Gallery ({draft.gallery.length} images)
                  </label>
                  <label className="mt-1 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                    <Upload className="h-3.5 w-3.5" />
                    Upload Gallery Images
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => handleImageUpload(e, true)}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Features (one per line)
                  </label>
                  <textarea
                    rows={3}
                    value={draft.featuresText}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, featuresText: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Benefits (one per line)
                  </label>
                  <textarea
                    rows={3}
                    value={draft.benefitsText}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, benefitsText: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Use Cases (one per line)
                  </label>
                  <textarea
                    rows={3}
                    value={draft.useCasesText}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, useCasesText: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              {/* Process & FAQs */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Delivery Process (Title | Description per line)
                  </label>
                  <textarea
                    rows={3}
                    value={draft.processText}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, processText: e.target.value }))
                    }
                    placeholder="Discovery | Clarify project goals"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Service FAQs (Question | Answer per line)
                  </label>
                  <textarea
                    rows={3}
                    value={draft.faqsText}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, faqsText: e.target.value }))
                    }
                    placeholder="How long does delivery take? | Typically 3–5 days."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              {/* Smart Service Finder Keywords & Synonyms */}
              <div className="grid gap-4 rounded-xl border border-royal-100 bg-royal-50/40 p-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-royal-800">
                    Search Keywords (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={draft.keywordsText}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, keywordsText: e.target.value }))
                    }
                    placeholder="laptop repair, ssd upgrade, pc maintenance"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-royal-800">
                    Natural-Language Synonyms (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={draft.synonymsText}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, synonymsText: e.target.value }))
                    }
                    placeholder="fix my slow laptop, broken screen, overheating pc"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    SEO Title
                  </label>
                  <input
                    type="text"
                    value={draft.seo_title}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, seo_title: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    SEO Description
                  </label>
                  <input
                    type="text"
                    value={draft.seo_description}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        seo_description: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-6 pt-2">
                <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-800">
                  <input
                    type="checkbox"
                    checked={draft.is_published}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        is_published: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded border-slate-300 text-royal-600"
                  />
                  Published on Public Website
                </label>
                <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-800">
                  <input
                    type="checkbox"
                    checked={draft.is_featured}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        is_featured: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded border-slate-300 text-royal-600"
                  />
                  Feature on Homepage
                </label>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3 border-t border-slate-100 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save Service
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
