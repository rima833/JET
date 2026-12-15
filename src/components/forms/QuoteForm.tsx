'use client';

import { useState, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  MessageCircle,
  Send,
  Upload,
  X,
} from 'lucide-react';
import {
  ALLOWED_QUOTE_ATTACHMENT_TYPES,
  MAX_QUOTE_ATTACHMENT_BYTES,
  quoteRequestSchema,
  type QuoteRequestFormValues,
} from '@/lib/validations';
import { Button } from '@/components/ui/Button';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import type { Service } from '@/types/database';

interface QuoteFormProps {
  services: Service[];
  initialServiceSlug?: string;
  whatsappNumber: string;
}

const BUDGET_RANGES = [
  'Under ₦50,000',
  '₦50,000 – ₦150,000',
  '₦150,000 – ₦500,000',
  '₦500,000 – ₦1,500,000',
  '₦1,500,000+',
  'To be discussed after technical scoping',
];

export function QuoteForm({
  services,
  initialServiceSlug,
  whatsappNumber,
}: QuoteFormProps) {
  const preselected = services.find((s) => s.slug === initialServiceSlug);

  const [submitting, setSubmitting] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [submittedQuote, setSubmittedQuote] = useState<{
    referenceNumber: string;
    serviceName: string;
  } | null>(null);
  const lastFingerprintRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<QuoteRequestFormValues>({
    resolver: zodResolver(quoteRequestSchema),
    defaultValues: {
      full_name: '',
      company_name: '',
      email: '',
      phone: '',
      service_id: preselected?.id || '',
      service_name: preselected?.title || (services[0]?.title ?? 'Custom Engineering / Technology Service'),
      project_description: '',
      estimated_budget: '',
      preferred_contact_method: 'phone',
      preferred_completion_date: '',
      attachment_path: '',
      attachment_name: '',
      website: '',
    },
  });

  const handleServiceSelect = (value: string) => {
    const matched = services.find((s) => s.id === value);
    if (matched) {
      setValue('service_id', matched.id, { shouldValidate: true });
      setValue('service_name', matched.title, { shouldValidate: true });
    } else {
      setValue('service_id', '', { shouldValidate: true });
      setValue('service_name', value || 'Other / Custom Requirement', {
        shouldValidate: true,
      });
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const file = event.target.files?.[0];
    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (!ALLOWED_QUOTE_ATTACHMENT_TYPES.includes(file.type)) {
      setFileError(
        'Unsupported file type. Allowed: PDF, PNG, JPG, WEBP, DOC, DOCX, or ZIP.'
      );
      setSelectedFile(null);
      event.target.value = '';
      return;
    }

    if (file.size > MAX_QUOTE_ATTACHMENT_BYTES) {
      setFileError('File exceeds the 10 MB maximum size limit.');
      setSelectedFile(null);
      event.target.value = '';
      return;
    }

    setSelectedFile(file);
  };

  const onSubmit = async (values: QuoteRequestFormValues) => {
    const fingerprint = JSON.stringify([
      values.email.trim().toLowerCase(),
      values.service_name,
      values.project_description.trim(),
    ]);
    if (submitting || lastFingerprintRef.current === fingerprint) {
      toast.info('This quotation request has already been submitted.');
      return;
    }

    setSubmitting(true);
    setServerError(null);

    try {
      let attachmentPath = '';
      let attachmentName = '';

      if (selectedFile) {
        setUploadingFile(true);
        const formData = new FormData();
        formData.append('file', selectedFile);

        const uploadRes = await fetch('/api/uploads/quote-attachment', {
          method: 'POST',
          body: formData,
        });
        const uploadData = await uploadRes.json();
        setUploadingFile(false);

        if (!uploadRes.ok) {
          throw new Error(
            uploadData.error || 'Failed to upload your project attachment.'
          );
        }

        attachmentPath = uploadData.path;
        attachmentName = uploadData.name;
      }

      const response = await fetch('/api/quotes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...values,
          attachment_path: attachmentPath,
          attachment_name: attachmentName,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || 'Unable to submit quotation request. Please try again.'
        );
      }

      lastFingerprintRef.current = fingerprint;
      setSubmittedQuote({
        referenceNumber: data.referenceNumber,
        serviceName: values.service_name,
      });
      toast.success(`Quotation request logged! Ref: ${data.referenceNumber}`);
      setSelectedFile(null);
      reset();
    } catch (error) {
      setUploadingFile(false);
      const msg =
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred while submitting your quotation request.';
      setServerError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedQuote) {
    const whatsappFollowUp = buildWhatsAppUrl({
      phone: whatsappNumber,
      type: 'quote',
      serviceName: submittedQuote.serviceName,
      referenceNumber: submittedQuote.referenceNumber,
    });

    return (
      <div
        className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-8"
        role="status"
        aria-live="polite"
      >
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h3 className="mt-4 font-display text-2xl font-bold text-navy-900">
          Quotation Request Received
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-slate-700">
          Your project brief for{' '}
          <strong className="text-navy-900">{submittedQuote.serviceName}</strong>{' '}
          has been submitted to JUPLEX Engineering Technologies and is now in
          our review queue.
        </p>

        <div className="mt-5 rounded-xl border border-emerald-200 bg-white px-5 py-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Quotation Reference Number
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-royal-700">
            {submittedQuote.referenceNumber}
          </div>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-slate-600">
          Please note: This confirms receipt of your brief and is not an
          automated price quote. Our team will evaluate your specifications and
          reach out via your preferred contact method with an official quotation
          in NGN.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Button
            type="button"
            variant="primary"
            onClick={() => {
              setSubmittedQuote(null);
              lastFingerprintRef.current = null;
            }}
          >
            Submit Another Request
          </Button>
          <a
            href={whatsappFollowUp}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-emerald-300 bg-white px-4 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
          >
            <MessageCircle className="h-4 w-4" />
            Follow Up on WhatsApp
          </a>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
      {/* Honeypot */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="quote-website">Website</label>
        <input
          id="quote-website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          {...register('website')}
        />
      </div>

      {serverError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{serverError}</span>
        </div>
      )}

      {/* Client Identity */}
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="q_full_name"
            className="block text-sm font-semibold text-slate-800"
          >
            Full Name <span className="text-red-500">*</span>
          </label>
          <input
            id="q_full_name"
            type="text"
            autoComplete="name"
            placeholder="Your full name"
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
            {...register('full_name')}
          />
          {errors.full_name && (
            <p className="mt-1 text-xs text-red-600">{errors.full_name.message}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="q_company"
            className="block text-sm font-semibold text-slate-800"
          >
            Company / Organisation{' '}
            <span className="font-normal text-slate-400">(Optional)</span>
          </label>
          <input
            id="q_company"
            type="text"
            autoComplete="organization"
            placeholder="Business or institution name"
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
            {...register('company_name')}
          />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="q_email"
            className="block text-sm font-semibold text-slate-800"
          >
            Email Address <span className="text-red-500">*</span>
          </label>
          <input
            id="q_email"
            type="email"
            autoComplete="email"
            placeholder="name@company.com"
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
            {...register('email')}
          />
          {errors.email && (
            <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="q_phone"
            className="block text-sm font-semibold text-slate-800"
          >
            Phone Number <span className="text-red-500">*</span>
          </label>
          <input
            id="q_phone"
            type="tel"
            autoComplete="tel"
            placeholder="+234 800 000 0000"
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
            {...register('phone')}
          />
          {errors.phone && (
            <p className="mt-1 text-xs text-red-600">{errors.phone.message}</p>
          )}
        </div>
      </div>

      {/* Service Selection */}
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="q_service"
            className="block text-sm font-semibold text-slate-800"
          >
            Service Required <span className="text-red-500">*</span>
          </label>
          <select
            id="q_service"
            defaultValue={preselected?.id || (services[0]?.id ?? 'custom')}
            onChange={(e) => handleServiceSelect(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
          >
            {services.map((service) => (
              <option key={service.id} value={service.id}>
                {service.title} ({service.category})
              </option>
            ))}
            <option value="Other / Custom Multi-Service Project">
              Other / Custom Multi-Service Project
            </option>
          </select>
          <input type="hidden" {...register('service_id')} />
          <input type="hidden" {...register('service_name')} />
          {errors.service_name && (
            <p className="mt-1 text-xs text-red-600">
              {errors.service_name.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="q_budget"
            className="block text-sm font-semibold text-slate-800"
          >
            Estimated Budget{' '}
            <span className="font-normal text-slate-400">(Optional)</span>
          </label>
          <select
            id="q_budget"
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
            {...register('estimated_budget')}
          >
            <option value="">Select estimated range (optional)</option>
            {BUDGET_RANGES.map((range) => (
              <option key={range} value={range}>
                {range}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Preferred contact & completion date */}
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="q_contact_method"
            className="block text-sm font-semibold text-slate-800"
          >
            Preferred Contact Method <span className="text-red-500">*</span>
          </label>
          <select
            id="q_contact_method"
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
            {...register('preferred_contact_method')}
          >
            <option value="phone">Phone Call</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="email">Email</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="q_completion_date"
            className="block text-sm font-semibold text-slate-800"
          >
            Preferred Completion Date{' '}
            <span className="font-normal text-slate-400">(Optional)</span>
          </label>
          <input
            id="q_completion_date"
            type="date"
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
            {...register('preferred_completion_date')}
          />
          {errors.preferred_completion_date && (
            <p className="mt-1 text-xs text-red-600">
              {errors.preferred_completion_date.message}
            </p>
          )}
        </div>
      </div>

      {/* Project description */}
      <div>
        <label
          htmlFor="q_description"
          className="block text-sm font-semibold text-slate-800"
        >
          Project Description &amp; Specifications{' '}
          <span className="text-red-500">*</span>
        </label>
        <textarea
          id="q_description"
          rows={5}
          placeholder="Include quantities, dimensions, garment sizes, device model, software features, or any key technical requirements..."
          className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
          {...register('project_description')}
        />
        {errors.project_description && (
          <p className="mt-1 text-xs text-red-600">
            {errors.project_description.message}
          </p>
        )}
      </div>

      {/* File attachment */}
      <div>
        <label
          htmlFor="q_attachment"
          className="block text-sm font-semibold text-slate-800"
        >
          Supporting Document / Artwork{' '}
          <span className="font-normal text-slate-400">
            (Optional — PDF, PNG, JPG, WEBP, DOC/DOCX, ZIP up to 10 MB)
          </span>
        </label>
        <div className="mt-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4">
          {selectedFile ? (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <FileText className="h-5 w-5 shrink-0 text-royal-600" />
                <div className="truncate">
                  <p className="truncate text-sm font-medium text-navy-900">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB &middot;
                    Stored privately for JUPLEX staff review only
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedFile(null);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                aria-label="Remove attached file"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <label
              htmlFor="q_attachment"
              className="flex cursor-pointer flex-col items-center justify-center gap-1.5 py-2 text-center"
            >
              <Upload className="h-5 w-5 text-royal-600" />
              <span className="text-sm font-medium text-navy-900">
                Click to attach a brief, logo file, or specification sheet
              </span>
              <span className="text-xs text-slate-500">
                Private encrypted upload &middot; Max 10 MB
              </span>
            </label>
          )}
          <input
            ref={fileInputRef}
            id="q_attachment"
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.zip"
            onChange={handleFileChange}
            className="sr-only"
          />
        </div>
        {fileError && <p className="mt-1 text-xs text-red-600">{fileError}</p>}
      </div>

      <div className="flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500">
          Your submission and attachments are private and accessible only to
          authorised JUPLEX Engineering Technologies staff.
        </p>
        <Button type="submit" variant="primary" size="lg" disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {uploadingFile ? 'Uploading File...' : 'Submitting Request...'}
            </>
          ) : (
            <>
              <Send className="h-4 w-4" />
              Submit Quotation Request
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
