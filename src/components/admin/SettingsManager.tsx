'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { ImageIcon, Loader2, RotateCcw, Save, Upload } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/Button';
import type { SiteSettings } from '@/types/database';

export function SettingsManager({
  initialSettings,
}: {
  initialSettings: SiteSettings;
}) {
  const [settings, setSettings] = useState<SiteSettings>(initialSettings);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingAboutImage, setUploadingAboutImage] = useState(false);

  const handleAboutImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAboutImage(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('bucket', 'site-assets');
      const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'About image upload failed.');
      setSettings((prev) => ({
        ...prev,
        company_info: { ...prev.company_info, about_image_url: data.url },
      }));
      toast.success(
        'About Us image uploaded. Click Save All Settings to publish it live.'
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'About image upload failed.'
      );
    } finally {
      setUploadingAboutImage(false);
      e.target.value = '';
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('bucket', 'site-assets');
      const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Logo upload failed.');
      setSettings((prev) => ({
        ...prev,
        company_info: { ...prev.company_info, logo_url: data.url },
      }));
      toast.success('Official logo uploaded. Click Save Settings to apply.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Logo upload failed.');
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const supabase = createClient();
      const entries: Array<{ setting_key: keyof SiteSettings; setting_value: unknown }> = [
        { setting_key: 'company_info', setting_value: settings.company_info },
        { setting_key: 'social_links', setting_value: settings.social_links },
        { setting_key: 'footer_info', setting_value: settings.footer_info },
        { setting_key: 'seo_defaults', setting_value: settings.seo_defaults },
      ];

      const { error } = await supabase
        .from('site_settings')
        .upsert(entries, { onConflict: 'setting_key' });

      if (error) throw error;

      await fetch('/api/admin/revalidate', { method: 'POST' }).catch(() => {});
      toast.success('Website settings saved and published live.');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to save settings.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="max-w-4xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-navy-900">
            Website Settings
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Changes saved here immediately update the public website navigation,
            contact pages, footer, and SEO metadata without code deployments.
          </p>
        </div>
        <Button type="submit" variant="primary" disabled={saving}>
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save All Settings
        </Button>
      </div>

      {/* Company Identity & Contact */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-navy-900">
          Company Profile &amp; Contact Information
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Company Name
            </label>
            <input
              type="text"
              value={settings.company_info.company_name}
              onChange={(e) =>
                setSettings((p) => ({
                  ...p,
                  company_info: { ...p.company_info, company_name: e.target.value },
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Official Email
            </label>
            <input
              type="email"
              value={settings.company_info.email}
              onChange={(e) =>
                setSettings((p) => ({
                  ...p,
                  company_info: { ...p.company_info, email: e.target.value },
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Primary Phone
            </label>
            <input
              type="text"
              value={settings.company_info.phone_primary}
              onChange={(e) =>
                setSettings((p) => ({
                  ...p,
                  company_info: { ...p.company_info, phone_primary: e.target.value },
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Secondary Phone
            </label>
            <input
              type="text"
              value={settings.company_info.phone_secondary}
              onChange={(e) =>
                setSettings((p) => ({
                  ...p,
                  company_info: {
                    ...p.company_info,
                    phone_secondary: e.target.value,
                  },
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              WhatsApp Number (digits, e.g. 2347060567594)
            </label>
            <input
              type="text"
              value={settings.company_info.whatsapp_number}
              onChange={(e) =>
                setSettings((p) => ({
                  ...p,
                  company_info: {
                    ...p.company_info,
                    whatsapp_number: e.target.value,
                  },
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Office Address
            </label>
            <input
              type="text"
              value={settings.company_info.address}
              onChange={(e) =>
                setSettings((p) => ({
                  ...p,
                  company_info: { ...p.company_info, address: e.target.value },
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Working Hours
            </label>
            <input
              type="text"
              value={settings.company_info.working_hours}
              onChange={(e) =>
                setSettings((p) => ({
                  ...p,
                  company_info: { ...p.company_info, working_hours: e.target.value },
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Company Logo URL (Leave empty to use JUPLEX typographic wordmark)
          </label>
          <div className="mt-1 flex gap-2">
            <input
              type="text"
              value={settings.company_info.logo_url}
              onChange={(e) =>
                setSettings((p) => ({
                  ...p,
                  company_info: { ...p.company_info, logo_url: e.target.value },
                }))
              }
              placeholder="https://... or upload official logo"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
              {uploadingLogo ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              Upload Logo
              <input
                type="file"
                accept="image/*"
                onChange={handleLogoUpload}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        {/* About Us — Who We Are Right-Side Image */}
        <div className="border-t border-slate-100 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <ImageIcon className="h-3.5 w-3.5 text-royal-600" />
                About Us (&ldquo;Who We Are&rdquo;) Right-Side Image
              </label>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Displayed beside the &ldquo;Who We Are&rdquo; section on the About Us page. Recommended landscape photo (10:7 or 16:10).
              </p>
            </div>
            {settings.company_info.about_image_url && (
              <button
                type="button"
                onClick={() =>
                  setSettings((p) => ({
                    ...p,
                    company_info: { ...p.company_info, about_image_url: '' },
                  }))
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-red-600 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset to Default
              </button>
            )}
          </div>

          <div className="mt-3 grid gap-4 sm:grid-cols-12 sm:items-center">
            <div className="sm:col-span-5">
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-navy-900 p-1.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={
                    settings.company_info.about_image_url?.trim() ||
                    '/images/hero-engineering.svg'
                  }
                  alt="About Us Who We Are preview"
                  className="aspect-[10/7] w-full rounded-lg object-cover"
                />
              </div>
            </div>
            <div className="space-y-2.5 sm:col-span-7">
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-royal-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-royal-700">
                  {uploadingAboutImage ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  {uploadingAboutImage ? 'Uploading...' : 'Upload About Image'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAboutImageUpload}
                    className="sr-only"
                  />
                </label>
              </div>
              <input
                type="text"
                value={settings.company_info.about_image_url || ''}
                onChange={(e) =>
                  setSettings((p) => ({
                    ...p,
                    company_info: {
                      ...p.company_info,
                      about_image_url: e.target.value,
                    },
                  }))
                }
                placeholder="https://... or upload an image above (leave empty for default)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Social Media Links */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-navy-900">
          Social Media Profiles
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {(['facebook', 'instagram', 'linkedin', 'twitter'] as const).map(
            (key) => (
              <div key={key}>
                <label className="block text-xs font-semibold capitalize text-slate-700">
                  {key} URL
                </label>
                <input
                  type="url"
                  value={settings.social_links[key]}
                  onChange={(e) =>
                    setSettings((p) => ({
                      ...p,
                      social_links: { ...p.social_links, [key]: e.target.value },
                    }))
                  }
                  placeholder={`https://${key}.com/...`}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )
          )}
        </div>
      </section>

      {/* Footer & SEO Defaults */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-navy-900">
          Footer &amp; Default SEO Metadata
        </h2>
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Footer Summary Description
          </label>
          <textarea
            rows={2}
            value={settings.footer_info.description}
            onChange={(e) =>
              setSettings((p) => ({
                ...p,
                footer_info: { ...p.footer_info, description: e.target.value },
              }))
            }
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Footer Copyright Text
          </label>
          <input
            type="text"
            value={settings.footer_info.copyright}
            onChange={(e) =>
              setSettings((p) => ({
                ...p,
                footer_info: { ...p.footer_info, copyright: e.target.value },
              }))
            }
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Default SEO Title
          </label>
          <input
            type="text"
            value={settings.seo_defaults.default_title}
            onChange={(e) =>
              setSettings((p) => ({
                ...p,
                seo_defaults: { ...p.seo_defaults, default_title: e.target.value },
              }))
            }
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Default SEO Meta Description
          </label>
          <textarea
            rows={2}
            value={settings.seo_defaults.default_description}
            onChange={(e) =>
              setSettings((p) => ({
                ...p,
                seo_defaults: {
                  ...p.seo_defaults,
                  default_description: e.target.value,
                },
              }))
            }
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            SEO Keywords (comma-separated)
          </label>
          <input
            type="text"
            value={settings.seo_defaults.keywords}
            onChange={(e) =>
              setSettings((p) => ({
                ...p,
                seo_defaults: { ...p.seo_defaults, keywords: e.target.value },
              }))
            }
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
      </section>
    </form>
  );
}
