'use client';

import { useState, useRef } from 'react';
import { toast } from 'sonner';
import {
  ArrowDown,
  ArrowUp,
  CalendarClock,
  Eye,
  EyeOff,
  GripVertical,
  ImagePlus,
  Images,
  Loader2,
  Pencil,
  Plus,
  Power,
  Save,
  SlidersHorizontal,
  Smartphone,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { JuplexLoader } from '@/components/brand/JuplexLoader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import type {
  HeroSlide,
  HeroSlideshowSettings,
  ImageFitMode,
  OverlayStyle,
  SlideTransitionOverride,
  SlideTransitionStyle,
  TextAlignment,
} from '@/types/database';

const FOCAL_POINTS = [
  { label: 'Top Left', value: 'top left' },
  { label: 'Top', value: 'top' },
  { label: 'Top Right', value: 'top right' },
  { label: 'Left', value: 'left' },
  { label: 'Center', value: 'center' },
  { label: 'Right', value: 'right' },
  { label: 'Bottom Left', value: 'bottom left' },
  { label: 'Bottom', value: 'bottom' },
  { label: 'Bottom Right', value: 'bottom right' },
];

const DURATION_PRESETS = [
  { label: '3s', ms: 3000 },
  { label: '5s', ms: 5000 },
  { label: '7s', ms: 7000 },
  { label: '10s', ms: 10000 },
  { label: '15s', ms: 15000 },
];

const SPEED_PRESETS = [
  { label: 'Fast (350ms)', ms: 350 },
  { label: 'Normal (700ms)', ms: 700 },
  { label: 'Slow (1200ms)', ms: 1200 },
];

const TRANSITION_OPTIONS: Array<{
  value: SlideTransitionStyle;
  label: string;
  desc: string;
}> = [
  { value: 'crossfade', label: 'Crossfade', desc: 'Clean, seamless opacity dissolve' },
  { value: 'slide', label: 'Smooth Slide', desc: 'Gentle directional horizontal glide' },
  { value: 'zoom', label: 'Zoom Transition', desc: 'Subtle scale-in focal reveal' },
  { value: 'cinematic', label: 'Cinematic Fade', desc: 'Soft drift with refined depth' },
  { value: 'ken-burns', label: 'Ken Burns', desc: 'Slow continuous motion zoom' },
];

interface SlideDraft {
  id?: string;
  title: string;
  subtitle: string;
  description: string;
  image_url: string;
  mobile_image_url: string;
  storage_path: string;
  mobile_storage_path: string;
  alt_text: string;
  button_text: string;
  button_url: string;
  transition_style: SlideTransitionOverride;
  image_fit: ImageFitMode;
  image_position: string;
  tablet_image_position: string;
  mobile_image_position: string;
  overlay_style: OverlayStyle;
  overlay_opacity: number;
  text_alignment: TextAlignment;
  show_title: boolean;
  show_description: boolean;
  show_button: boolean;
  is_featured: boolean;
  is_active: boolean;
  is_published: boolean;
  starts_at: string;
  ends_at: string;
}

const EMPTY_DRAFT: SlideDraft = {
  title: '',
  subtitle: '',
  description: '',
  image_url: '',
  mobile_image_url: '',
  storage_path: '',
  mobile_storage_path: '',
  alt_text: '',
  button_text: '',
  button_url: '',
  transition_style: 'inherit',
  image_fit: 'cover',
  image_position: 'center',
  tablet_image_position: '',
  mobile_image_position: '',
  overlay_style: 'gradient',
  overlay_opacity: 0.45,
  text_alignment: 'left',
  show_title: true,
  show_description: true,
  show_button: true,
  is_featured: false,
  is_active: true,
  is_published: true,
  starts_at: '',
  ends_at: '',
};

function toLocalDatetimeInput(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function getScheduleStatus(slide: HeroSlide): 'scheduled' | 'expired' | null {
  const now = Date.now();
  if (slide.starts_at && new Date(slide.starts_at).getTime() > now) {
    return 'scheduled';
  }
  if (slide.ends_at && new Date(slide.ends_at).getTime() < now) {
    return 'expired';
  }
  return null;
}

export function HeroSlidesManager({
  initialSlides,
  initialSettings,
}: {
  initialSlides: HeroSlide[];
  initialSettings: HeroSlideshowSettings;
}) {
  const [activeTab, setActiveTab] = useState<'slides' | 'settings'>('slides');
  const [slides, setSlides] = useState<HeroSlide[]>(initialSlides);
  const [settings, setSettings] = useState<HeroSlideshowSettings>(initialSettings);

  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState<SlideDraft>(EMPTY_DRAFT);
  const [savingSlide, setSavingSlide] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [uploadingDesktop, setUploadingDesktop] = useState(false);
  const [uploadingMobile, setUploadingMobile] = useState(false);
  const [bulkUploading, setBulkUploading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<HeroSlide | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [reordering, setReordering] = useState(false);

  const dragIndexRef = useRef<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const revalidatePublic = async () => {
    await fetch('/api/admin/revalidate', { method: 'POST' }).catch(() => {});
  };

  const uploadHeroImage = async (
    file: File,
    variant: 'desktop' | 'mobile'
  ): Promise<{ url: string; storagePath: string }> => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('variant', variant);

    const res = await fetch('/api/admin/hero-slides/upload', {
      method: 'POST',
      body: fd,
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Image upload failed.');
    }
    return { url: data.url, storagePath: data.storagePath };
  };

  const handleDesktopFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingDesktop(true);
    try {
      const { url, storagePath } = await uploadHeroImage(file, 'desktop');
      setDraft((prev) => ({
        ...prev,
        image_url: url,
        storage_path: storagePath,
        alt_text:
          prev.alt_text ||
          file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '),
      }));
      toast.success('Image optimised to WebP and uploaded to hero-slides.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingDesktop(false);
      e.target.value = '';
    }
  };

  const handleMobileFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingMobile(true);
    try {
      const { url, storagePath } = await uploadHeroImage(file, 'mobile');
      setDraft((prev) => ({
        ...prev,
        mobile_image_url: url,
        mobile_storage_path: storagePath,
      }));
      toast.success('Mobile-specific image uploaded.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingMobile(false);
      e.target.value = '';
    }
  };

  // Multi-image batch upload
  const handleBulkUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setBulkUploading(true);
    try {
      const supabase = createClient();
      const createdSlides: HeroSlide[] = [];
      let nextOrder =
        slides.reduce((max, s) => Math.max(max, s.display_order), 0) + 1;

      for (const file of files) {
        const { url, storagePath } = await uploadHeroImage(file, 'desktop');
        const readableName = file.name
          .replace(/\.[^.]+$/, '')
          .replace(/[-_]+/g, ' ')
          .trim();

        const { data, error } = await supabase
          .from('hero_slides')
          .insert({
            title: readableName || `Hero Slide ${nextOrder}`,
            image_url: url,
            storage_path: storagePath,
            alt_text: readableName || 'JUPLEX Engineering Technologies hero showcase',
            image_fit: settings.default_image_fit,
            image_position: settings.default_image_position,
            overlay_style: settings.default_overlay_style,
            overlay_opacity: settings.default_overlay_opacity,
            text_alignment: settings.text_alignment,
            display_order: nextOrder,
            is_active: true,
            is_published: false, // saved as draft for review before publishing
          })
          .select('*')
          .single();

        if (error) throw error;
        createdSlides.push({
          ...(data as HeroSlide),
          overlay_opacity: Number(data.overlay_opacity ?? 0.45),
        });
        nextOrder++;
      }

      setSlides((prev) => [...prev, ...createdSlides]);
      toast.success(
        `Uploaded ${createdSlides.length} image(s) as Draft slides. Review & publish when ready!`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Multi-image upload failed.'
      );
    } finally {
      setBulkUploading(false);
      e.target.value = '';
    }
  };

  const openCreate = () => {
    setDraft({
      ...EMPTY_DRAFT,
      image_fit: settings.default_image_fit,
      image_position: settings.default_image_position,
      overlay_style: settings.default_overlay_style,
      overlay_opacity: settings.default_overlay_opacity,
      text_alignment: settings.text_alignment,
    });
    setModalOpen(true);
  };

  const openEdit = (slide: HeroSlide) => {
    setDraft({
      id: slide.id,
      title: slide.title,
      subtitle: slide.subtitle || '',
      description: slide.description || '',
      image_url: slide.image_url,
      mobile_image_url: slide.mobile_image_url || '',
      storage_path: slide.storage_path || '',
      mobile_storage_path: slide.mobile_storage_path || '',
      alt_text: slide.alt_text,
      button_text: slide.button_text || '',
      button_url: slide.button_url || '',
      transition_style: slide.transition_style,
      image_fit: slide.image_fit,
      image_position: slide.image_position || 'center',
      tablet_image_position: slide.tablet_image_position || '',
      mobile_image_position: slide.mobile_image_position || '',
      overlay_style: slide.overlay_style,
      overlay_opacity: Number(slide.overlay_opacity ?? 0.45),
      text_alignment: slide.text_alignment,
      show_title: slide.show_title,
      show_description: slide.show_description,
      show_button: slide.show_button,
      is_featured: slide.is_featured,
      is_active: slide.is_active,
      is_published: slide.is_published,
      starts_at: toLocalDatetimeInput(slide.starts_at),
      ends_at: toLocalDatetimeInput(slide.ends_at),
    });
    setModalOpen(true);
  };

  const handleSaveSlide = async (publishOverride?: boolean) => {
    if (!draft.image_url.trim()) {
      toast.error('Please upload or specify a hero slide image first.');
      return;
    }

    const startsIso = draft.starts_at
      ? new Date(draft.starts_at).toISOString()
      : null;
    const endsIso = draft.ends_at ? new Date(draft.ends_at).toISOString() : null;

    if (startsIso && endsIso && new Date(endsIso) <= new Date(startsIso)) {
      toast.error('End date/time must be later than start date/time.');
      return;
    }

    setSavingSlide(true);
    try {
      const supabase = createClient();
      const isPublished =
        publishOverride !== undefined ? publishOverride : draft.is_published;

      const payload = {
        title: draft.title.trim(),
        subtitle: draft.subtitle.trim() || null,
        description: draft.description.trim() || null,
        image_url: draft.image_url.trim(),
        mobile_image_url: draft.mobile_image_url.trim() || null,
        storage_path: draft.storage_path.trim() || null,
        mobile_storage_path: draft.mobile_storage_path.trim() || null,
        alt_text:
          draft.alt_text.trim() ||
          draft.title.trim() ||
          'JUPLEX Engineering Technologies showcase',
        button_text: draft.button_text.trim() || null,
        button_url: draft.button_url.trim() || null,
        transition_style: draft.transition_style,
        image_fit: draft.image_fit,
        image_position: draft.image_position.trim() || 'center',
        tablet_image_position: draft.tablet_image_position.trim() || null,
        mobile_image_position: draft.mobile_image_position.trim() || null,
        overlay_style: draft.overlay_style,
        overlay_opacity: Number(draft.overlay_opacity),
        text_alignment: draft.text_alignment,
        show_title: draft.show_title,
        show_description: draft.show_description,
        show_button: draft.show_button,
        is_featured: draft.is_featured,
        is_active: draft.is_active,
        is_published: isPublished,
        starts_at: startsIso,
        ends_at: endsIso,
      };

      if (draft.id) {
        const { data, error } = await supabase
          .from('hero_slides')
          .update(payload)
          .eq('id', draft.id)
          .select('*')
          .single();
        if (error) throw error;
        const updated = {
          ...(data as HeroSlide),
          overlay_opacity: Number(data.overlay_opacity ?? 0.45),
        };
        setSlides((prev) => prev.map((s) => (s.id === draft.id ? updated : s)));
        toast.success(
          isPublished ? 'Slide saved & published live.' : 'Slide saved as draft.'
        );
      } else {
        const nextOrder =
          slides.reduce((max, s) => Math.max(max, s.display_order), 0) + 1;
        const { data, error } = await supabase
          .from('hero_slides')
          .insert({ ...payload, display_order: nextOrder })
          .select('*')
          .single();
        if (error) throw error;
        const created = {
          ...(data as HeroSlide),
          overlay_opacity: Number(data.overlay_opacity ?? 0.45),
        };
        setSlides((prev) => [...prev, created]);
        toast.success(
          isPublished
            ? 'New slide created & published live.'
            : 'New slide saved as draft.'
        );
      }

      await revalidatePublic();
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save slide.');
    } finally {
      setSavingSlide(false);
    }
  };

  const toggleSlideFlag = async (
    slide: HeroSlide,
    field: 'is_published' | 'is_active' | 'is_featured'
  ) => {
    try {
      const supabase = createClient();
      const nextVal = !slide[field];

      if (field === 'is_featured' && nextVal) {
        await supabase
          .from('hero_slides')
          .update({ is_featured: false })
          .neq('id', slide.id);
      }

      const { data, error } = await supabase
        .from('hero_slides')
        .update({ [field]: nextVal })
        .eq('id', slide.id)
        .select('*')
        .single();
      if (error) throw error;

      setSlides((prev) =>
        prev.map((s) => {
          if (s.id === slide.id) {
            return {
              ...(data as HeroSlide),
              overlay_opacity: Number(data.overlay_opacity ?? 0.45),
            };
          }
          if (field === 'is_featured' && nextVal) {
            return { ...s, is_featured: false };
          }
          return s;
        })
      );

      await revalidatePublic();
      toast.success('Slide status updated.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  // Persist reordered slide sequence
  const persistOrder = async (ordered: HeroSlide[]) => {
    const withOrder = ordered.map((s, idx) => ({ ...s, display_order: idx + 1 }));
    setSlides(withOrder);
    setReordering(true);
    try {
      const supabase = createClient();
      await Promise.all(
        withOrder.map((slide) =>
          supabase
            .from('hero_slides')
            .update({ display_order: slide.display_order })
            .eq('id', slide.id)
        )
      );
      await revalidatePublic();
      toast.success('Slide sequence saved.');
    } catch {
      toast.error('Failed to persist slide order.');
    } finally {
      setReordering(false);
    }
  };

  const moveSlide = (fromIndex: number, toIndex: number) => {
    if (
      fromIndex === toIndex ||
      toIndex < 0 ||
      toIndex >= slides.length
    ) {
      return;
    }
    const next = [...slides];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    void persistOrder(next);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch('/api/admin/hero-slides/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: deleteTarget.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete slide.');

      setSlides((prev) => prev.filter((s) => s.id !== deleteTarget.id));
      toast.success('Slide deleted safely.');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setDeleting(false);
    }
  };

  const handleSaveSettings = async (override?: Partial<HeroSlideshowSettings>) => {
    const nextSettings = { ...settings, ...override };
    setSettings(nextSettings);
    setSavingSettings(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('hero_slideshow_settings')
        .update({
          slideshow_enabled: nextSettings.slideshow_enabled,
          autoplay_enabled: nextSettings.autoplay_enabled,
          default_slide_duration: Math.min(
            60000,
            Math.max(1500, Number(nextSettings.default_slide_duration) || 5000)
          ),
          transition_duration: Math.min(
            3000,
            Math.max(200, Number(nextSettings.transition_duration) || 700)
          ),
          default_transition: nextSettings.default_transition,
          default_image_fit: nextSettings.default_image_fit,
          default_image_position: nextSettings.default_image_position,
          default_overlay_style: nextSettings.default_overlay_style,
          default_overlay_opacity: Number(nextSettings.default_overlay_opacity),
          show_navigation: nextSettings.show_navigation,
          show_indicators: nextSettings.show_indicators,
          pause_on_hover: nextSettings.pause_on_hover,
          pause_when_hidden: nextSettings.pause_when_hidden,
          enable_ken_burns: nextSettings.enable_ken_burns,
          respect_reduced_motion: nextSettings.respect_reduced_motion,
          show_titles: nextSettings.show_titles,
          show_descriptions: nextSettings.show_descriptions,
          show_buttons: nextSettings.show_buttons,
          text_alignment: nextSettings.text_alignment,
          desktop_image_fit: nextSettings.desktop_image_fit,
          tablet_image_fit: nextSettings.tablet_image_fit,
          mobile_image_fit: nextSettings.mobile_image_fit,
        })
        .eq('singleton_key', 'default');

      if (error) throw error;
      await revalidatePublic();
      toast.success('Slideshow settings updated and synced live.');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to save slideshow settings.'
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const publishedCount = slides.filter(
    (s) => s.is_published && s.is_active && getScheduleStatus(s) !== 'expired'
  ).length;

  return (
    <div className="space-y-6">
      {/* Header & Quick Controls */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-navy-900">
            Hero Slideshow Manager
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Control the live right-hand hero slideshow on the JUPLEX homepage —
            drag to reorder, schedule slides, and tune transitions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              handleSaveSettings({
                slideshow_enabled: !settings.slideshow_enabled,
              })
            }
            className={cn(
              'inline-flex h-10 items-center gap-2 rounded-lg border px-3.5 text-xs font-semibold transition-colors cursor-pointer',
              settings.slideshow_enabled
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
            )}
          >
            <Power className="h-3.5 w-3.5" />
            {settings.slideshow_enabled ? 'Slideshow Active' : 'Slideshow Paused'}
          </button>

          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 transition-colors hover:border-royal-500 hover:text-royal-600">
            {bulkUploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ImagePlus className="h-4 w-4" />
            )}
            Upload Multiple
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              multiple
              onChange={handleBulkUpload}
              disabled={bulkUploading}
              className="sr-only"
            />
          </label>

          <Button type="button" variant="primary" size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add Slide
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center justify-between border-b border-slate-200">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('slides')}
            className={cn(
              'inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer',
              activeTab === 'slides'
                ? 'border-royal-600 text-royal-600'
                : 'border-transparent text-slate-500 hover:text-navy-900'
            )}
          >
            <Images className="h-4 w-4" />
            Slides ({slides.length}) &middot; {publishedCount} Live
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={cn(
              'inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer',
              activeTab === 'settings'
                ? 'border-royal-600 text-royal-600'
                : 'border-transparent text-slate-500 hover:text-navy-900'
            )}
          >
            <SlidersHorizontal className="h-4 w-4" />
            Slideshow Settings
          </button>
        </div>

        {reordering && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-royal-600">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Saving order...
          </span>
        )}
      </div>

      {bulkUploading && (
        <div className="flex items-center gap-3 rounded-2xl border border-royal-200 bg-royal-50/70 p-4">
          <JuplexLoader
            size="sm"
            label="Compressing & uploading images to Supabase Storage (hero-slides)..."
            className="flex-row gap-3"
          />
        </div>
      )}

      {/* TAB 1: SLIDES CRUD + DRAG & DROP */}
      {activeTab === 'slides' && (
        <>
          {slides.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <Images className="mx-auto h-10 w-10 text-slate-300" />
              <h2 className="mt-3 font-display text-lg font-bold text-navy-900">
                No Hero Slides Configured
              </h2>
              <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
                The homepage currently shows the built-in fallback image. Upload
                one or more images to start rotating your hero slideshow.
              </p>
              <Button
                type="button"
                variant="primary"
                className="mt-5"
                onClick={openCreate}
              >
                <Plus className="h-4 w-4" />
                Add First Slide
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-slate-500">
                Tip: Drag cards by the handle to reorder the public slideshow
                sequence, or use the up/down arrows on mobile.
              </p>

              {slides.map((slide, idx) => {
                const scheduleState = getScheduleStatus(slide);
                return (
                  <div
                    key={slide.id}
                    draggable
                    onDragStart={() => {
                      dragIndexRef.current = idx;
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverIndex(idx);
                    }}
                    onDragLeave={() => setDragOverIndex(null)}
                    onDrop={() => {
                      const from = dragIndexRef.current;
                      dragIndexRef.current = null;
                      setDragOverIndex(null);
                      if (from !== null && from !== idx) {
                        moveSlide(from, idx);
                      }
                    }}
                    className={cn(
                      'flex flex-col gap-4 rounded-2xl border bg-white p-4 transition-all sm:flex-row sm:items-center',
                      dragOverIndex === idx
                        ? 'border-royal-500 ring-2 ring-royal-500/20'
                        : 'border-slate-200 hover:border-slate-300'
                    )}
                  >
                    {/* Drag Handle + Order */}
                    <div className="flex items-center gap-2 sm:flex-col">
                      <span
                        className="cursor-grab text-slate-400 hover:text-navy-900 active:cursor-grabbing"
                        title="Drag to reorder"
                      >
                        <GripVertical className="h-5 w-5" />
                      </span>
                      <span className="font-mono text-xs font-bold text-slate-500">
                        #{idx + 1}
                      </span>
                    </div>

                    {/* Exact 10:7 Hero Thumbnail Preview */}
                    <div className="relative aspect-[10/7] w-full shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-navy-950 sm:w-44">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={slide.image_url}
                        alt={slide.alt_text}
                        style={{
                          objectFit: slide.image_fit,
                          objectPosition: slide.image_position || 'center',
                        }}
                        className="h-full w-full"
                      />
                      {slide.mobile_image_url && (
                        <span
                          title="Has dedicated mobile image"
                          className="absolute right-1.5 bottom-1.5 inline-flex items-center gap-1 rounded-md bg-navy-950/80 px-1.5 py-0.5 text-[10px] font-medium text-gold-400"
                        >
                          <Smartphone className="h-3 w-3" />
                          Mobile
                        </span>
                      )}
                    </div>

                    {/* Info */}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={slide.is_published ? 'green' : 'slate'}>
                          {slide.is_published ? 'Published' : 'Draft'}
                        </Badge>
                        {!slide.is_active && (
                          <Badge variant="red">Disabled</Badge>
                        )}
                        {slide.is_featured && (
                          <Badge variant="gold">Featured</Badge>
                        )}
                        {scheduleState === 'scheduled' && (
                          <Badge variant="royal">
                            <CalendarClock className="h-3 w-3" />
                            Scheduled
                          </Badge>
                        )}
                        {scheduleState === 'expired' && (
                          <Badge variant="red">Expired</Badge>
                        )}
                      </div>

                      <h3 className="mt-1.5 truncate font-display text-base font-bold text-navy-900">
                        {slide.title || 'Untitled Slide'}
                      </h3>
                      {slide.description && (
                        <p className="mt-0.5 line-clamp-1 text-xs text-slate-600">
                          {slide.description}
                        </p>
                      )}
                      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-400">
                        <span>Fit: {slide.image_fit}</span>
                        <span>Focus: {slide.image_position}</span>
                        <span>Overlay: {slide.overlay_style}</span>
                        <span>Transition: {slide.transition_style}</span>
                      </div>
                    </div>

                    {/* Row Controls */}
                    <div className="flex flex-wrap items-center gap-1 sm:justify-end">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveSlide(idx, idx - 1)}
                        title="Move earlier"
                        className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-navy-900 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === slides.length - 1}
                        onClick={() => moveSlide(idx, idx + 1)}
                        title="Move later"
                        className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-navy-900 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSlideFlag(slide, 'is_published')}
                        title={slide.is_published ? 'Unpublish' : 'Publish'}
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-navy-900 cursor-pointer"
                      >
                        {slide.is_published ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSlideFlag(slide, 'is_featured')}
                        title="Set as featured slide"
                        className={cn(
                          'rounded-lg p-2 hover:bg-amber-50 cursor-pointer',
                          slide.is_featured
                            ? 'text-amber-600'
                            : 'text-slate-400 hover:text-amber-600'
                        )}
                      >
                        <Star className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(slide)}
                        title="Edit slide"
                        className="rounded-lg p-2 text-slate-500 hover:bg-royal-50 hover:text-royal-600 cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(slide)}
                        title="Delete slide"
                        className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* TAB 2: ADVANCED SLIDESHOW SETTINGS */}
      {activeTab === 'settings' && (
        <div className="max-w-4xl space-y-6">
          {/* Playback & Timing */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
            <h2 className="font-display text-lg font-bold text-navy-900">
              Playback &amp; Timing
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm font-medium text-navy-900">
                <span>Enable Hero Slideshow</span>
                <input
                  type="checkbox"
                  checked={settings.slideshow_enabled}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      slideshow_enabled: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-royal-600"
                />
              </label>
              <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm font-medium text-navy-900">
                <span>Automatic Playback (Autoplay)</span>
                <input
                  type="checkbox"
                  checked={settings.autoplay_enabled}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      autoplay_enabled: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-royal-600"
                />
              </label>
            </div>

            {/* Slide Duration */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Slide Duration ({(settings.default_slide_duration / 1000).toFixed(1)}s)
              </label>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {DURATION_PRESETS.map((preset) => (
                  <button
                    key={preset.ms}
                    type="button"
                    onClick={() =>
                      setSettings((s) => ({
                        ...s,
                        default_slide_duration: preset.ms,
                      }))
                    }
                    className={cn(
                      'rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer',
                      settings.default_slide_duration === preset.ms
                        ? 'bg-royal-600 text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:border-royal-300'
                    )}
                  >
                    {preset.label}
                  </button>
                ))}
                <div className="flex items-center gap-1.5 pl-2">
                  <span className="text-xs text-slate-500">Custom (sec):</span>
                  <input
                    type="number"
                    min={2}
                    max={60}
                    step={0.5}
                    value={Number((settings.default_slide_duration / 1000).toFixed(1))}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        default_slide_duration: Math.round(
                          Math.max(1.5, Number(e.target.value) || 5) * 1000
                        ),
                      }))
                    }
                    className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Transition Effect */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Default Transition Effect
              </label>
              <div className="mt-2 grid gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
                {TRANSITION_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      setSettings((s) => ({
                        ...s,
                        default_transition: opt.value,
                      }))
                    }
                    className={cn(
                      'rounded-xl border p-3 text-left transition-all cursor-pointer',
                      settings.default_transition === opt.value
                        ? 'border-royal-600 bg-royal-50/70 ring-1 ring-royal-600'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    )}
                  >
                    <div className="text-xs font-bold text-navy-900">
                      {opt.label}
                    </div>
                    <div className="mt-0.5 text-[11px] leading-snug text-slate-500">
                      {opt.desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Transition Speed */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Transition Speed ({settings.transition_duration} ms)
              </label>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {SPEED_PRESETS.map((preset) => (
                  <button
                    key={preset.ms}
                    type="button"
                    onClick={() =>
                      setSettings((s) => ({
                        ...s,
                        transition_duration: preset.ms,
                      }))
                    }
                    className={cn(
                      'rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer',
                      settings.transition_duration === preset.ms
                        ? 'bg-royal-600 text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:border-royal-300'
                    )}
                  >
                    {preset.label}
                  </button>
                ))}
                <input
                  type="range"
                  min={200}
                  max={2500}
                  step={50}
                  value={settings.transition_duration}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      transition_duration: Number(e.target.value),
                    }))
                  }
                  className="ml-2 w-36 accent-royal-600"
                />
              </div>
            </div>
          </section>

          {/* Interactive Controls & Motion */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-navy-900">
              Controls &amp; Accessibility
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { key: 'show_navigation', label: 'Show Previous / Next Arrows' },
                { key: 'show_indicators', label: 'Show Pagination Dots' },
                { key: 'pause_on_hover', label: 'Pause Autoplay on Mouse Hover' },
                { key: 'pause_when_hidden', label: 'Pause When Browser Tab Hidden' },
                { key: 'enable_ken_burns', label: 'Enable Subtle Ken Burns Motion' },
                { key: 'respect_reduced_motion', label: 'Respect prefers-reduced-motion' },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm text-slate-800"
                >
                  <span>{item.label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(
                      settings[item.key as keyof HeroSlideshowSettings]
                    )}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        [item.key]: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-royal-600"
                  />
                </label>
              ))}
            </div>
          </section>

          {/* Responsive Image Display, Overlay & Captions */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
            <h2 className="font-display text-lg font-bold text-navy-900">
              Responsive Display, Overlay &amp; Captions
            </h2>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Desktop Image Fit
                </label>
                <select
                  value={settings.desktop_image_fit}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      desktop_image_fit: e.target.value as ImageFitMode,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="cover">Cover (Fill frame)</option>
                  <option value="contain">Contain (Show full image)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Tablet Image Fit
                </label>
                <select
                  value={settings.tablet_image_fit}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      tablet_image_fit: e.target.value as ImageFitMode,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="cover">Cover</option>
                  <option value="contain">Contain</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Mobile Image Fit
                </label>
                <select
                  value={settings.mobile_image_fit}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      mobile_image_fit: e.target.value as ImageFitMode,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="cover">Cover</option>
                  <option value="contain">Contain</option>
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Default Overlay Style
                </label>
                <select
                  value={settings.default_overlay_style}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      default_overlay_style: e.target.value as OverlayStyle,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="none">None</option>
                  <option value="light">Light Overlay</option>
                  <option value="dark">Dark Overlay</option>
                  <option value="gradient">Bottom Gradient</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Default Overlay Opacity ({Math.round(settings.default_overlay_opacity * 100)}%)
                </label>
                <input
                  type="range"
                  min={0}
                  max={0.95}
                  step={0.05}
                  value={settings.default_overlay_opacity}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      default_overlay_opacity: Number(e.target.value),
                    }))
                  }
                  className="mt-3 w-full accent-royal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Default Caption Alignment
                </label>
                <select
                  value={settings.text_alignment}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      text_alignment: e.target.value as TextAlignment,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                  <option value="right">Right</option>
                </select>
              </div>
            </div>

            <div className="grid gap-3 pt-2 sm:grid-cols-3">
              {[
                { key: 'show_titles', label: 'Show Slide Titles' },
                { key: 'show_descriptions', label: 'Show Descriptions' },
                { key: 'show_buttons', label: 'Show Slide CTA Buttons' },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm text-slate-800"
                >
                  <span>{item.label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(
                      settings[item.key as keyof HeroSlideshowSettings]
                    )}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        [item.key]: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-royal-600"
                  />
                </label>
              ))}
            </div>
          </section>

          <div className="flex justify-end">
            <Button
              type="button"
              variant="primary"
              size="lg"
              disabled={savingSettings}
              onClick={() => handleSaveSettings()}
            >
              {savingSettings ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save Slideshow Settings
            </Button>
          </div>
        </div>
      )}

      {/* ADD / EDIT SLIDE MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/65 p-4 backdrop-blur-xs">
          <div className="max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="font-display text-xl font-bold text-navy-900">
                {draft.id ? 'Edit Hero Slide' : 'Add New Hero Slide'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 grid gap-6 lg:grid-cols-12">
              {/* Live 10:7 Hero Frame Preview Column */}
              <div className="space-y-4 lg:col-span-5">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Live Hero Container Preview (10:7)
                </div>
                <div className="relative aspect-[10/7] w-full overflow-hidden rounded-xl border border-slate-300 bg-navy-950">
                  {draft.image_url ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={draft.image_url}
                        alt={draft.alt_text || 'Slide preview'}
                        style={{
                          objectFit: draft.image_fit,
                          objectPosition: draft.image_position || 'center',
                        }}
                        className="h-full w-full"
                      />
                      {draft.overlay_style !== 'none' && (
                        <div
                          className="pointer-events-none absolute inset-0"
                          style={{
                            background:
                              draft.overlay_style === 'light'
                                ? `rgba(255,255,255,${draft.overlay_opacity})`
                                : draft.overlay_style === 'dark'
                                  ? `rgba(6,13,27,${draft.overlay_opacity})`
                                  : `linear-gradient(180deg, rgba(6,13,27,${Math.max(0.05, draft.overlay_opacity * 0.25)}) 0%, rgba(6,13,27,${Math.min(0.92, draft.overlay_opacity * 1.35)}) 100%)`,
                          }}
                        />
                      )}
                      <div
                        className={cn(
                          'absolute inset-x-0 bottom-0 flex flex-col p-4',
                          draft.text_alignment === 'center'
                            ? 'items-center text-center'
                            : draft.text_alignment === 'right'
                              ? 'items-end text-right'
                              : 'items-start text-left'
                        )}
                      >
                        {draft.subtitle && draft.show_description && (
                          <span className="mb-1 rounded-full bg-navy-950/75 px-2 py-0.5 text-[10px] font-semibold uppercase text-gold-400">
                            {draft.subtitle}
                          </span>
                        )}
                        {draft.title && draft.show_title && (
                          <div className="font-display text-sm font-bold text-white">
                            {draft.title}
                          </div>
                        )}
                        {draft.description && draft.show_description && (
                          <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-200">
                            {draft.description}
                          </p>
                        )}
                        {draft.button_text && draft.show_button && (
                          <span className="mt-2 rounded-md bg-white/20 px-2.5 py-1 text-[11px] font-semibold text-white">
                            {draft.button_text}
                          </span>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center p-6 text-center text-xs text-slate-400">
                      <Upload className="mb-2 h-6 w-6 text-slate-500" />
                      Upload an image to preview how it sits inside the homepage
                      hero frame.
                    </div>
                  )}
                </div>

                {/* Desktop Upload */}
                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-navy-900">
                      Desktop / Primary Image *
                    </span>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-royal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-royal-700">
                      {uploadingDesktop ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      Upload Image
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        onChange={handleDesktopFile}
                        className="sr-only"
                      />
                    </label>
                  </div>
                  <input
                    type="text"
                    value={draft.image_url}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, image_url: e.target.value }))
                    }
                    placeholder="Or paste image URL..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>

                {/* Optional Mobile Image Upload */}
                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-navy-900">
                      Optional Mobile Image (&lt;640px)
                    </span>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                      {uploadingMobile ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Smartphone className="h-3.5 w-3.5" />
                      )}
                      Upload Mobile
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        onChange={handleMobileFile}
                        className="sr-only"
                      />
                    </label>
                  </div>
                  <input
                    type="text"
                    value={draft.mobile_image_url}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        mobile_image_url: e.target.value,
                      }))
                    }
                    placeholder="Optional separate mobile image URL"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>

                {/* Visual 9-Point Focal Selector */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Image Focal Point ({draft.image_position})
                  </label>
                  <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                    {FOCAL_POINTS.map((fp) => (
                      <button
                        key={fp.value}
                        type="button"
                        onClick={() =>
                          setDraft((p) => ({ ...p, image_position: fp.value }))
                        }
                        className={cn(
                          'rounded-md border px-2 py-1.5 text-[11px] font-medium transition-colors cursor-pointer',
                          draft.image_position === fp.value
                            ? 'border-royal-600 bg-royal-50 text-royal-700'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        )}
                      >
                        {fp.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Fields Column */}
              <div className="space-y-4 lg:col-span-7">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Slide Title
                    </label>
                    <input
                      type="text"
                      value={draft.title}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, title: e.target.value }))
                      }
                      placeholder="e.g. Commercial DTF Printing"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Subtitle / Eyebrow
                    </label>
                    <input
                      type="text"
                      value={draft.subtitle}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, subtitle: e.target.value }))
                      }
                      placeholder="e.g. Abuja Production Studio"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Short Description
                  </label>
                  <textarea
                    rows={2}
                    value={draft.description}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, description: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Alternative Text (Accessibility) *
                  </label>
                  <input
                    type="text"
                    value={draft.alt_text}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, alt_text: e.target.value }))
                    }
                    placeholder="Describe what is shown in this slide image"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Optional Button Text
                    </label>
                    <input
                      type="text"
                      value={draft.button_text}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, button_text: e.target.value }))
                      }
                      placeholder="e.g. View Printing Services"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Optional Button URL
                    </label>
                    <input
                      type="text"
                      value={draft.button_url}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, button_url: e.target.value }))
                      }
                      placeholder="/services or /request-quote"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Display Fit
                    </label>
                    <select
                      value={draft.image_fit}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          image_fit: e.target.value as ImageFitMode,
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="cover">Cover</option>
                      <option value="contain">Contain</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Transition Override
                    </label>
                    <select
                      value={draft.transition_style}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          transition_style: e.target
                            .value as SlideTransitionOverride,
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="inherit">Use Global Default</option>
                      {TRANSITION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Text Alignment
                    </label>
                    <select
                      value={draft.text_alignment}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          text_alignment: e.target.value as TextAlignment,
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Image Overlay
                    </label>
                    <select
                      value={draft.overlay_style}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          overlay_style: e.target.value as OverlayStyle,
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="none">None</option>
                      <option value="light">Light Overlay</option>
                      <option value="dark">Dark Overlay</option>
                      <option value="gradient">Bottom Gradient</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Overlay Opacity ({Math.round(draft.overlay_opacity * 100)}%)
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={0.95}
                      step={0.05}
                      value={draft.overlay_opacity}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          overlay_opacity: Number(e.target.value),
                        }))
                      }
                      className="mt-3 w-full accent-royal-600"
                    />
                  </div>
                </div>

                {/* Scheduling */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Schedule Start (Optional)
                    </label>
                    <input
                      type="datetime-local"
                      value={draft.starts_at}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, starts_at: e.target.value }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Schedule End (Auto-hide after)
                    </label>
                    <input
                      type="datetime-local"
                      value={draft.ends_at}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, ends_at: e.target.value }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                {/* Display & Status Toggles */}
                <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-slate-100 pt-3 text-xs font-medium text-slate-700">
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={draft.show_title}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, show_title: e.target.checked }))
                      }
                      className="h-4 w-4 accent-royal-600"
                    />
                    Show Title
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={draft.show_description}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          show_description: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-royal-600"
                    />
                    Show Description
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={draft.show_button}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          show_button: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-royal-600"
                    />
                    Show Button
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={draft.is_active}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, is_active: e.target.checked }))
                      }
                      className="h-4 w-4 accent-royal-600"
                    />
                    Active
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={draft.is_featured}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          is_featured: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-royal-600"
                    />
                    Featured Slide
                  </label>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={savingSlide}
                onClick={() => handleSaveSlide(false)}
              >
                Save as Draft
              </Button>
              <Button
                type="button"
                variant="primary"
                disabled={savingSlide}
                onClick={() => handleSaveSlide(true)}
              >
                {savingSlide ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save &amp; Publish
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h2 className="font-display text-lg font-bold text-navy-900">
              Delete Hero Slide?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to permanently remove{' '}
              <strong>{deleteTarget.title || 'this slide'}</strong>? Any
              associated file in Supabase Storage will only be removed after
              confirming no other slide references it.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                disabled={deleting}
                onClick={confirmDelete}
              >
                {deleting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
                Confirm Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
