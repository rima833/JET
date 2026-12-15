'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import {
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Plus,
  Save,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import type { Testimonial, UserRole } from '@/types/database';

interface TestimonialDraft {
  id?: string;
  customer_name: string;
  company_name: string;
  testimonial: string;
  rating: number;
  image_url: string;
  is_published: boolean;
  display_order: number;
}

const EMPTY_DRAFT: TestimonialDraft = {
  customer_name: '',
  company_name: '',
  testimonial: '',
  rating: 5,
  image_url: '',
  is_published: true,
  display_order: 0,
};

export function TestimonialsManager({
  initialTestimonials,
  userRole,
}: {
  initialTestimonials: Testimonial[];
  userRole: UserRole;
}) {
  const [items, setItems] = useState<Testimonial[]>(initialTestimonials);
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState<TestimonialDraft>(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);

  const revalidatePublic = async () => {
    await fetch('/api/admin/revalidate', { method: 'POST' }).catch(() => {});
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        customer_name: draft.customer_name.trim(),
        company_name: draft.company_name.trim() || null,
        testimonial: draft.testimonial.trim(),
        rating: Math.min(5, Math.max(1, Number(draft.rating) || 5)),
        image_url: draft.image_url.trim() || null,
        is_published: draft.is_published,
        display_order: Number(draft.display_order) || 0,
      };

      const supabase = createClient();
      if (draft.id) {
        const { data, error } = await supabase
          .from('testimonials')
          .update(payload)
          .eq('id', draft.id)
          .select('*')
          .single();
        if (error) throw error;
        setItems((prev) =>
          prev.map((item) =>
            item.id === draft.id ? (data as Testimonial) : item
          )
        );
        toast.success('Testimonial updated.');
      } else {
        const { data, error } = await supabase
          .from('testimonials')
          .insert(payload)
          .select('*')
          .single();
        if (error) throw error;
        setItems((prev) => [...prev, data as Testimonial]);
        toast.success('Verified testimonial added.');
      }

      await revalidatePublic();
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (item: Testimonial) => {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('testimonials')
        .update({ is_published: !item.is_published })
        .eq('id', item.id)
        .select('*')
        .single();
      if (error) throw error;
      setItems((prev) =>
        prev.map((t) => (t.id === item.id ? (data as Testimonial) : t))
      );
      await revalidatePublic();
      toast.success(item.is_published ? 'Unpublished.' : 'Published.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleDelete = async (item: Testimonial) => {
    if (userRole !== 'admin') {
      toast.error('Only administrators can delete testimonials.');
      return;
    }
    if (!window.confirm(`Delete testimonial from ${item.customer_name}?`)) {
      return;
    }
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('testimonials')
        .delete()
        .eq('id', item.id);
      if (error) throw error;
      setItems((prev) => prev.filter((t) => t.id !== item.id));
      await revalidatePublic();
      toast.success('Testimonial deleted.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-navy-900">
            Verified Testimonials
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Only add genuine, verified customer feedback. Published testimonials
            automatically appear on the public homepage.
          </p>
        </div>
        <Button
          type="button"
          variant="primary"
          onClick={() => {
            setDraft({ ...EMPTY_DRAFT, display_order: items.length + 1 });
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Add Verified Testimonial
        </Button>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
          <Star className="mx-auto h-10 w-10 text-slate-300" />
          <h2 className="mt-3 font-display text-lg font-bold text-navy-900">
            No Testimonials Yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            JUPLEX never displays fabricated testimonials. Add your first
            verified client review when ready.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-0.5 text-gold-500">
                    {Array.from({ length: item.rating }).map((_, idx) => (
                      <Star
                        key={idx}
                        className="h-4 w-4 fill-gold-500 text-gold-500"
                      />
                    ))}
                  </div>
                  <Badge variant={item.is_published ? 'green' : 'slate'}>
                    {item.is_published ? 'Published' : 'Draft'}
                  </Badge>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-700">
                  &ldquo;{item.testimonial}&rdquo;
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                <div>
                  <div className="text-sm font-bold text-navy-900">
                    {item.customer_name}
                  </div>
                  {item.company_name && (
                    <div className="text-xs text-slate-500">
                      {item.company_name}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => togglePublish(item)}
                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 cursor-pointer"
                  >
                    {item.is_published ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDraft({
                        id: item.id,
                        customer_name: item.customer_name,
                        company_name: item.company_name || '',
                        testimonial: item.testimonial,
                        rating: item.rating,
                        image_url: item.image_url || '',
                        is_published: item.is_published,
                        display_order: item.display_order,
                      });
                      setModalOpen(true);
                    }}
                    className="rounded-lg p-2 text-slate-500 hover:bg-royal-50 hover:text-royal-600 cursor-pointer"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  {userRole === 'admin' && (
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="font-display text-xl font-bold text-navy-900">
                {draft.id ? 'Edit Testimonial' : 'Add Verified Testimonial'}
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
                    Customer Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={draft.customer_name}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, customer_name: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Company / Role
                  </label>
                  <input
                    type="text"
                    value={draft.company_name}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, company_name: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Verified Review Text *
                </label>
                <textarea
                  required
                  rows={4}
                  value={draft.testimonial}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, testimonial: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Rating (1–5)
                  </label>
                  <select
                    value={draft.rating}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, rating: Number(e.target.value) }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} Stars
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
                    value={draft.display_order}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        display_order: Number(e.target.value),
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={draft.is_published}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, is_published: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-slate-300"
                />
                Publish on Public Homepage
              </label>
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
                Save Testimonial
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
