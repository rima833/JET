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
  Upload,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatDate, slugify } from '@/lib/utils';
import {
  SERVICE_CATEGORIES,
  type Project,
  type ServiceCategory,
  type UserRole,
} from '@/types/database';

interface ProjectDraft {
  id?: string;
  title: string;
  slug: string;
  category: ServiceCategory;
  description: string;
  cover_image: string;
  gallery: string[];
  completion_date: string;
  is_sample: boolean;
  is_featured: boolean;
  is_published: boolean;
}

const EMPTY_PROJECT: ProjectDraft = {
  title: '',
  slug: '',
  category: 'Technology & IT Services',
  description: '',
  cover_image: '',
  gallery: [],
  completion_date: '',
  is_sample: false,
  is_featured: false,
  is_published: true,
};

export function PortfolioManager({
  initialProjects,
  userRole,
}: {
  initialProjects: Project[];
  userRole: UserRole;
}) {
  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState<ProjectDraft>(EMPTY_PROJECT);
  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);

  const revalidatePublic = async () => {
    await fetch('/api/admin/revalidate', { method: 'POST' }).catch(() => {});
  };

  const uploadImage = async (file: File): Promise<string> => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('bucket', 'portfolio-images');
    const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Image upload failed.');
    return data.url as string;
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    try {
      const url = await uploadImage(file);
      setDraft((prev) => ({ ...prev, cover_image: url }));
      toast.success('Cover image uploaded.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingCover(false);
      e.target.value = '';
    }
  };

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingGallery(true);
    try {
      const urls: string[] = [];
      for (const file of files) {
        const url = await uploadImage(file);
        urls.push(url);
      }
      setDraft((prev) => ({ ...prev, gallery: [...prev.gallery, ...urls] }));
      toast.success(`Uploaded ${urls.length} gallery image(s).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gallery upload failed.');
    } finally {
      setUploadingGallery(false);
      e.target.value = '';
    }
  };

  const openEdit = (project: Project) => {
    setDraft({
      id: project.id,
      title: project.title,
      slug: project.slug,
      category: project.category,
      description: project.description,
      cover_image: project.cover_image || '',
      gallery: project.gallery || [],
      completion_date: project.completion_date || '',
      is_sample: project.is_sample,
      is_featured: project.is_featured,
      is_published: project.is_published,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const finalSlug = slugify(draft.slug || draft.title);
      if (!finalSlug) throw new Error('Please enter a valid title and slug.');

      const payload = {
        title: draft.title.trim(),
        slug: finalSlug,
        category: draft.category,
        description: draft.description.trim(),
        cover_image: draft.cover_image.trim() || null,
        gallery: draft.gallery,
        completion_date: draft.completion_date || null,
        is_sample: draft.is_sample,
        is_featured: draft.is_featured,
        is_published: draft.is_published,
      };

      const supabase = createClient();
      if (draft.id) {
        const { data, error } = await supabase
          .from('projects')
          .update(payload)
          .eq('id', draft.id)
          .select('*')
          .single();
        if (error) throw error;
        setProjects((prev) =>
          prev.map((p) => (p.id === draft.id ? (data as Project) : p))
        );
        toast.success('Project updated.');
      } else {
        const { data, error } = await supabase
          .from('projects')
          .insert(payload)
          .select('*')
          .single();
        if (error) throw error;
        setProjects((prev) => [data as Project, ...prev]);
        toast.success('Project created.');
      }

      await revalidatePublic();
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const toggleField = async (
    project: Project,
    field: 'is_published' | 'is_featured'
  ) => {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('projects')
        .update({ [field]: !project[field] })
        .eq('id', project.id)
        .select('*')
        .single();
      if (error) throw error;
      setProjects((prev) =>
        prev.map((p) => (p.id === project.id ? (data as Project) : p))
      );
      await revalidatePublic();
      toast.success('Project updated.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleDelete = async (project: Project) => {
    if (userRole !== 'admin') {
      toast.error('Only administrators can delete portfolio projects.');
      return;
    }
    if (!window.confirm(`Delete project "${project.title}" permanently?`)) {
      return;
    }
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('projects')
        .delete()
        .eq('id', project.id);
      if (error) throw error;
      setProjects((prev) => prev.filter((p) => p.id !== project.id));
      await revalidatePublic();
      toast.success('Project deleted.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-navy-900">
            Portfolio Management
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Publish completed JUPLEX projects, upload multi-image galleries to
            Supabase Storage, and manage featured work.
          </p>
        </div>
        <Button
          type="button"
          variant="primary"
          onClick={() => {
            setDraft(EMPTY_PROJECT);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Add Project
        </Button>
      </div>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {projects.map((project) => (
          <div
            key={project.id}
            className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white"
          >
            <div className="relative aspect-[16/9] bg-navy-900">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={project.cover_image || '/images/hero-engineering.svg'}
                alt={project.title}
                className="h-full w-full object-cover"
              />
              <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                <Badge variant={project.is_published ? 'green' : 'slate'}>
                  {project.is_published ? 'Published' : 'Draft'}
                </Badge>
                {project.is_sample && <Badge variant="gold">Sample</Badge>}
                {project.is_featured && <Badge variant="royal">Featured</Badge>}
              </div>
            </div>

            <div className="flex flex-1 flex-col justify-between p-5">
              <div>
                <div className="text-xs font-semibold text-royal-600">
                  {project.category}
                </div>
                <h2 className="mt-1 font-display text-base font-bold text-navy-900">
                  {project.title}
                </h2>
                <p className="mt-2 line-clamp-2 text-xs text-slate-600">
                  {project.description}
                </p>
                {project.completion_date && (
                  <p className="mt-2 text-[11px] text-slate-400">
                    Completed: {formatDate(project.completion_date)}
                  </p>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => toggleField(project, 'is_published')}
                    title={project.is_published ? 'Unpublish' : 'Publish'}
                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-navy-900 cursor-pointer"
                  >
                    {project.is_published ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleField(project, 'is_featured')}
                    title={project.is_featured ? 'Unfeature' : 'Feature'}
                    className={`rounded-lg p-2 hover:bg-amber-50 cursor-pointer ${
                      project.is_featured
                        ? 'text-amber-600'
                        : 'text-slate-400 hover:text-amber-600'
                    }`}
                  >
                    <Star className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(project)}
                    className="rounded-lg p-2 text-slate-500 hover:bg-royal-50 hover:text-royal-600 cursor-pointer"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  {userRole === 'admin' && (
                    <button
                      type="button"
                      onClick={() => handleDelete(project)}
                      className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSave}
            className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="font-display text-xl font-bold text-navy-900">
                {draft.id ? 'Edit Project' : 'Add Portfolio Project'}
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
                    Project Title *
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

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Service Category *
                  </label>
                  <select
                    value={draft.category}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        category: e.target.value as ServiceCategory,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
                    Completion Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={draft.completion_date}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        completion_date: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Project Description *
                </label>
                <textarea
                  required
                  rows={4}
                  value={draft.description}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, description: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              {/* Cover Image */}
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Cover Image
                </label>
                <div className="mt-1 flex gap-2">
                  <input
                    type="text"
                    value={draft.cover_image}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, cover_image: e.target.value }))
                    }
                    placeholder="Upload or paste image URL"
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                    {uploadingCover ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    Upload
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleCoverUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              {/* Multi-image gallery */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-700">
                    Gallery Images ({draft.gallery.length})
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-royal-600 hover:text-royal-700">
                    {uploadingGallery ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    Upload Multiple Images
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleGalleryUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
                {draft.gallery.length > 0 && (
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {draft.gallery.map((url, idx) => (
                      <div
                        key={`${url}-${idx}`}
                        className="group relative overflow-hidden rounded-lg border border-slate-200"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt={`Gallery item ${idx + 1}`}
                          className="aspect-[16/10] w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              gallery: prev.gallery.filter((_, i) => i !== idx),
                            }))
                          }
                          aria-label="Remove gallery image"
                          className="absolute top-1 right-1 rounded-full bg-red-600 p-1 text-white opacity-90 hover:bg-red-700"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-5 pt-2">
                <label className="inline-flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={draft.is_published}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        is_published: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  Published
                </label>
                <label className="inline-flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={draft.is_featured}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        is_featured: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  Featured
                </label>
                <label className="inline-flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={draft.is_sample}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        is_sample: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  Mark as Illustrative Sample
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
                Save Project
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
