'use client';

import { useEffect, useState, useMemo, useRef } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { toast } from 'sonner';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Copy,
  FileText,
  Layers,
  Loader2,
  MessageCircle,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { ServiceIcon } from '@/components/brand/ServiceIcon';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonVariants } from '@/components/ui/Button';
import { calculatePricingEstimate } from '@/lib/pricing';
import {
  ALLOWED_QUOTE_ATTACHMENT_TYPES,
  MAX_QUOTE_ATTACHMENT_BYTES,
} from '@/lib/validations';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import { cn, formatNGN } from '@/lib/utils';
import type {
  PricingEstimateResult,
  QuotationFormQuestion,
  QuotationFormTemplate,
  Service,
} from '@/types/database';

interface SmartQuoteWizardProps {
  templates: QuotationFormTemplate[];
  services: Service[];
  initialServiceSlug?: string;
  initialTemplateSlug?: string;
  whatsappNumber: string;
}

const BUDGET_OPTIONS = [
  'Under ₦50,000',
  '₦50,000 – ₦150,000',
  '₦150,000 – ₦500,000',
  '₦500,000 – ₦1,500,000',
  '₦1,500,000+',
  'To be discussed after scoping',
];

const STEPS = [
  { id: 1, title: 'Select Services', shortTitle: 'Services', icon: Layers },
  {
    id: 2,
    title: 'Project Requirements',
    shortTitle: 'Requirements',
    icon: ClipboardList,
  },
  { id: 3, title: 'Contact & Files', shortTitle: 'Contact', icon: UserCheck },
  { id: 4, title: 'Review & Submit', shortTitle: 'Review', icon: Send },
];

function isQuestionAnswered(
  q: QuotationFormQuestion,
  value: unknown
): boolean {
  if (value === undefined || value === null) return false;
  if (q.field_type === 'checkbox') {
    return Array.isArray(value) && value.length > 0;
  }
  if (q.field_type === 'file') {
    return typeof value === 'object' && Boolean((value as { path?: string }).path);
  }
  return String(value).trim().length > 0;
}

export function SmartQuoteWizard({
  templates,
  services,
  initialServiceSlug,
  initialTemplateSlug,
  whatsappNumber,
}: SmartQuoteWizardProps) {
  const prefersReducedMotion = useReducedMotion();

  const preselectedService = services.find((s) => s.slug === initialServiceSlug);
  const preselectedTemplate = useMemo(() => {
    if (initialTemplateSlug) {
      const bySlug = templates.find((t) => t.slug === initialTemplateSlug);
      if (bySlug) return bySlug;
    }
    if (preselectedService) {
      const byServiceId = templates.find(
        (t) => t.service_id === preselectedService.id
      );
      if (byServiceId) return byServiceId;
    }
    return null;
  }, [initialTemplateSlug, preselectedService, templates]);

  const initialId = preselectedTemplate?.id || templates[0]?.id || '';

  const [step, setStep] = useState<number>(preselectedTemplate ? 2 : 1);
  const hasMountedStepRef = useRef(false);
  const [selectedTemplateIds, setSelectedTemplateIds] = useState<string[]>(
    initialId ? [initialId] : []
  );
  const [expandedTemplateIds, setExpandedTemplateIds] = useState<string[]>(
    initialId ? [initialId] : []
  );
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [showAddServiceDrawer, setShowAddServiceDrawer] = useState(false);
  const [addServiceSearch, setAddServiceSearch] = useState('');

  // Answers stored cleanly per template ID so multiple services never clash field keys
  const [answersByTemplate, setAnswersByTemplate] = useState<
    Record<string, Record<string, unknown>>
  >({});
  const [uploadingFieldKey, setUploadingFieldKey] = useState<string | null>(null);

  // Contact & summary fields
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [projectDescription, setProjectDescription] = useState('');
  const [estimatedBudget, setEstimatedBudget] = useState('');
  const [preferredContactMethod, setPreferredContactMethod] = useState<
    'phone' | 'whatsapp' | 'email'
  >('phone');
  const [preferredCompletionDate, setPreferredCompletionDate] = useState('');
  const [honeypot, setHoneypot] = useState('');

  // Optional main attachment
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const lastFingerprintRef = useRef<string | null>(null);

  const [confirmation, setConfirmation] = useState<{
    referenceNumber: string;
    serviceName: string;
    serviceNames: string[];
    email: string;
  } | null>(null);

  // Smoothly scroll back to top whenever moving between wizard steps or completing submission
  useEffect(() => {
    if (!hasMountedStepRef.current) {
      hasMountedStepRef.current = true;
      return;
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({
        top: 0,
        left: 0,
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
      });
    }
  }, [step, confirmation, prefersReducedMotion]);

  const categories = useMemo(() => {
    const unique = Array.from(
      new Set(templates.map((t) => t.category_label).filter(Boolean))
    );
    return ['All', ...unique];
  }, [templates]);

  const filteredStep1Templates = useMemo(() => {
    if (categoryFilter === 'All') return templates;
    return templates.filter((t) => t.category_label === categoryFilter);
  }, [templates, categoryFilter]);

  const selectedTemplates = useMemo(() => {
    const map = new Map(templates.map((t) => [t.id, t]));
    return selectedTemplateIds
      .map((id) => map.get(id))
      .filter((t): t is QuotationFormTemplate => Boolean(t));
  }, [templates, selectedTemplateIds]);

  const availableToAddTemplates = useMemo(() => {
    const selectedSet = new Set(selectedTemplateIds);
    const q = addServiceSearch.trim().toLowerCase();
    return templates.filter((t) => {
      if (selectedSet.has(t.id)) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.category_label.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
      );
    });
  }, [templates, selectedTemplateIds, addServiceSearch]);

  // Combined live NGN estimate across ALL selected services with enabled pricing rules
  const combinedEstimate = useMemo(() => {
    const perService: Array<{
      template: QuotationFormTemplate;
      estimate: PricingEstimateResult;
    }> = [];

    for (const template of selectedTemplates) {
      if (!template.pricing_rule?.is_enabled) continue;
      const ans = answersByTemplate[template.id] || {};
      const est = calculatePricingEstimate(template.pricing_rule, ans);
      if (est) {
        perService.push({ template, estimate: est });
      }
    }

    if (perService.length === 0) return null;

    const minEstimate = perService.reduce(
      (sum, item) => sum + item.estimate.minEstimate,
      0
    );
    const maxEstimate = perService.reduce(
      (sum, item) => sum + item.estimate.maxEstimate,
      0
    );

    return {
      minEstimate,
      maxEstimate,
      perService,
      unpricedCount: selectedTemplates.length - perService.length,
    };
  }, [selectedTemplates, answersByTemplate]);

  const toggleTemplateSelection = (template: QuotationFormTemplate) => {
    setFormError(null);
    setSelectedTemplateIds((prev) => {
      if (prev.includes(template.id)) {
        if (prev.length === 1) {
          toast.info('At least one service must remain selected.');
          return prev;
        }
        return prev.filter((id) => id !== template.id);
      }
      return [...prev, template.id];
    });
    setExpandedTemplateIds((prev) =>
      prev.includes(template.id) ? prev : [...prev, template.id]
    );
  };

  const handleAddServiceInStep2 = (template: QuotationFormTemplate) => {
    setFormError(null);
    setSelectedTemplateIds((prev) =>
      prev.includes(template.id) ? prev : [...prev, template.id]
    );
    setExpandedTemplateIds((prev) =>
      prev.includes(template.id) ? prev : [...prev, template.id]
    );
    setAddServiceSearch('');
    toast.success(`Added "${template.name}" to your quotation brief.`);
    if (availableToAddTemplates.length <= 1) {
      setShowAddServiceDrawer(false);
    }
  };

  const handleRemoveService = (templateId: string, templateName: string) => {
    if (selectedTemplateIds.length <= 1) {
      toast.info('Your quotation must include at least one service.');
      return;
    }
    setSelectedTemplateIds((prev) => prev.filter((id) => id !== templateId));
    setExpandedTemplateIds((prev) => prev.filter((id) => id !== templateId));
    setFormError(null);
    toast.info(`Removed "${templateName}" from your quotation.`);
  };

  const toggleExpandTemplate = (templateId: string) => {
    setExpandedTemplateIds((prev) =>
      prev.includes(templateId)
        ? prev.filter((id) => id !== templateId)
        : [...prev, templateId]
    );
  };

  const setAnswer = (templateId: string, fieldKey: string, value: unknown) => {
    setAnswersByTemplate((prev) => ({
      ...prev,
      [templateId]: {
        ...(prev[templateId] || {}),
        [fieldKey]: value,
      },
    }));
  };

  const toggleCheckboxOption = (
    templateId: string,
    fieldKey: string,
    optionValue: string
  ) => {
    setAnswersByTemplate((prev) => {
      const tplAnswers = prev[templateId] || {};
      const current = Array.isArray(tplAnswers[fieldKey])
        ? (tplAnswers[fieldKey] as string[])
        : [];
      const next = current.includes(optionValue)
        ? current.filter((v) => v !== optionValue)
        : [...current, optionValue];
      return {
        ...prev,
        [templateId]: {
          ...tplAnswers,
          [fieldKey]: next,
        },
      };
    });
  };

  const handleQuestionFileUpload = async (
    templateId: string,
    question: QuotationFormQuestion,
    file: File
  ) => {
    if (!ALLOWED_QUOTE_ATTACHMENT_TYPES.includes(file.type)) {
      toast.error(
        'Unsupported file format. Use PDF, PNG, JPG, WEBP, DOC, DOCX, or ZIP.'
      );
      return;
    }
    if (file.size > MAX_QUOTE_ATTACHMENT_BYTES) {
      toast.error('File exceeds the 10 MB limit.');
      return;
    }
    const uploadKey = `${templateId}:${question.field_key}`;
    setUploadingFieldKey(uploadKey);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/uploads/quote-attachment', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed.');
      setAnswer(templateId, question.field_key, {
        path: data.path,
        name: data.name,
      });
      toast.success(`Attached "${data.name}" securely.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'File upload failed.');
    } finally {
      setUploadingFieldKey(null);
    }
  };

  const getTemplateCompletion = (template: QuotationFormTemplate) => {
    const ans = answersByTemplate[template.id] || {};
    const required = template.questions.filter((q) => q.is_required);
    const missingRequired = required.filter(
      (q) => !isQuestionAnswered(q, ans[q.field_key])
    );
    const answeredTotal = template.questions.filter((q) =>
      isQuestionAnswered(q, ans[q.field_key])
    ).length;
    return {
      total: template.questions.length,
      answeredTotal,
      requiredTotal: required.length,
      missingRequiredCount: missingRequired.length,
      isComplete: missingRequired.length === 0,
    };
  };

  const validateStep2 = (): boolean => {
    if (selectedTemplates.length === 0) {
      setFormError('Please select at least one service to continue.');
      return false;
    }

    for (const template of selectedTemplates) {
      const ans = answersByTemplate[template.id] || {};
      for (const q of template.questions) {
        if (!q.is_required) continue;
        if (!isQuestionAnswered(q, ans[q.field_key])) {
          // Auto-expand the service card with the missing required answer
          setExpandedTemplateIds((prev) =>
            prev.includes(template.id) ? prev : [...prev, template.id]
          );
          const prefix =
            selectedTemplates.length > 1 ? ` under "${template.name}"` : '';
          setFormError(
            q.field_type === 'checkbox'
              ? `Please select at least one option for "${q.label}"${prefix}.`
              : `Please complete the required field "${q.label}"${prefix}.`
          );
          return false;
        }
      }
    }

    setFormError(null);
    return true;
  };

  const validateStep3 = (): boolean => {
    if (fullName.trim().length < 2) {
      setFormError('Please enter your full name.');
      return false;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setFormError('Please enter a valid email address.');
      return false;
    }
    if (phone.trim().length < 7) {
      setFormError('Please enter a valid phone number.');
      return false;
    }
    if (projectDescription.trim().length < 15) {
      setFormError(
        'Please describe your project requirements (at least 15 characters).'
      );
      return false;
    }
    setFormError(null);
    return true;
  };

  const handleNext = () => {
    if (step === 1) {
      if (selectedTemplates.length === 0) {
        setFormError('Please select at least one service to continue.');
        return;
      }
      setFormError(null);
      setExpandedTemplateIds(selectedTemplates.map((t) => t.id));
      setStep(2);
    } else if (step === 2) {
      if (validateStep2()) {
        setShowAddServiceDrawer(false);
        setStep(3);
      }
    } else if (step === 3) {
      if (validateStep3()) setStep(4);
    }
  };

  const handleStepClick = (targetStep: number) => {
    if (targetStep === step) return;
    if (targetStep < step) {
      setFormError(null);
      setStep(targetStep);
      return;
    }
    // Allow stepping forward one step at a time with validation
    if (targetStep === 2 && selectedTemplates.length > 0) {
      setFormError(null);
      setStep(2);
    } else if (targetStep === 3 && validateStep2()) {
      setStep(3);
    } else if (targetStep === 4 && validateStep2() && validateStep3()) {
      setStep(4);
    }
  };

  const handleSubmit = async () => {
    if (!validateStep2()) {
      setStep(2);
      return;
    }
    if (!validateStep3()) {
      setStep(3);
      return;
    }

    const fingerprint = JSON.stringify([
      email.trim().toLowerCase(),
      selectedTemplateIds,
      projectDescription.trim(),
    ]);
    if (submitting || lastFingerprintRef.current === fingerprint) {
      toast.info('This quotation request has already been submitted.');
      return;
    }

    setSubmitting(true);
    setFormError(null);

    try {
      let attachmentPath = '';
      let attachmentName = '';

      if (attachmentFile) {
        const fd = new FormData();
        fd.append('file', attachmentFile);
        const uploadRes = await fetch('/api/uploads/quote-attachment', {
          method: 'POST',
          body: fd,
        });
        const uploadData = await uploadRes.json();
        if (!uploadRes.ok) {
          throw new Error(uploadData.error || 'Attachment upload failed.');
        }
        attachmentPath = uploadData.path;
        attachmentName = uploadData.name;
      }

      const isMulti = selectedTemplates.length > 1;
      const formattedAnswers: Array<{
        question_id: string;
        field_key: string;
        question_label: string;
        answer_value: unknown;
      }> = [];

      for (const template of selectedTemplates) {
        const ans = answersByTemplate[template.id] || {};
        for (const q of template.questions) {
          if (!isQuestionAnswered(q, ans[q.field_key])) continue;
          formattedAnswers.push({
            question_id: q.id,
            field_key: isMulti ? `${template.slug}__${q.field_key}` : q.field_key,
            question_label: isMulti ? `[${template.name}] ${q.label}` : q.label,
            answer_value: ans[q.field_key],
          });
        }
      }

      const serviceNames = selectedTemplates.map((t) => {
        if (
          !isMulti &&
          preselectedService &&
          t.service_id === preselectedService.id
        ) {
          return preselectedService.title;
        }
        return t.name;
      });

      const primaryTemplate = selectedTemplates[0];
      const serviceLabel = serviceNames.join(' + ');

      const res = await fetch('/api/quotes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName.trim(),
          company_name: companyName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          service_id: primaryTemplate?.service_id || '',
          template_id: primaryTemplate?.id || '',
          selected_templates: selectedTemplates.map((t) => ({
            template_id: t.id,
            template_name: t.name,
            answers: answersByTemplate[t.id] || {},
          })),
          service_name: serviceLabel,
          project_description: projectDescription.trim(),
          estimated_budget: estimatedBudget,
          preferred_contact_method: preferredContactMethod,
          preferred_completion_date: preferredCompletionDate,
          attachment_path: attachmentPath,
          attachment_name: attachmentName,
          answers: formattedAnswers,
          website: honeypot,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to submit quotation request.');
      }

      lastFingerprintRef.current = fingerprint;
      setConfirmation({
        referenceNumber: data.referenceNumber,
        serviceName: serviceLabel,
        serviceNames,
        email: email.trim(),
      });
      toast.success(`Quotation logged! Ref: ${data.referenceNumber}`);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Submission failed. Please try again.';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const copyReference = async (refNum: string) => {
    try {
      await navigator.clipboard.writeText(refNum);
      setCopied(true);
      toast.success('Reference number copied to clipboard.');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.info(`Reference: ${refNum}`);
    }
  };

  const transitionTiming = prefersReducedMotion
    ? { duration: 0.01 }
    : { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const };

  // CONFIRMATION VIEW
  if (confirmation) {
    const whatsappUrl = buildWhatsAppUrl({
      phone: whatsappNumber,
      type: 'quote',
      serviceName: confirmation.serviceName,
      referenceNumber: confirmation.referenceNumber,
    });

    return (
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={transitionTiming}
        className="mx-auto max-w-3xl overflow-hidden rounded-3xl border border-emerald-200 bg-white shadow-xl shadow-navy-950/10"
        role="status"
        aria-live="polite"
      >
        <div className="relative overflow-hidden bg-gradient-to-r from-navy-950 via-navy-900 to-royal-900 px-6 py-8 text-white sm:px-10">
          <div className="inline-flex h-13 w-13 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <h2 className="mt-4 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
            Quotation Request Logged
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">
            Your specifications have been securely recorded with JUPLEX
            Engineering Technologies. Use your unique tracking reference below
            to check progress and review your official quotation once issued.
          </p>
        </div>

        <div className="p-6 sm:p-10">
          <div className="flex flex-wrap gap-2">
            {confirmation.serviceNames.map((name) => (
              <span
                key={name}
                className="inline-flex items-center gap-1.5 rounded-full border border-royal-200 bg-royal-50 px-3 py-1 text-xs font-semibold text-royal-800"
              >
                <Check className="h-3.5 w-3.5 text-royal-600" />
                {name}
              </span>
            ))}
          </div>

          <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-royal-200 bg-gradient-to-br from-royal-50/80 to-white p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-royal-700">
                Unique Quotation Reference
              </div>
              <div className="mt-1 font-mono text-2xl font-extrabold tracking-tight text-navy-900 sm:text-3xl">
                {confirmation.referenceNumber}
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => copyReference(confirmation.referenceNumber)}
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copy Reference
                </>
              )}
            </Button>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-slate-500">
            Verify ownership anytime with <strong>{confirmation.email}</strong>{' '}
            on our Quotation Tracking Portal. Official NGN pricing is issued
            after our specialists review your specifications.
          </p>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link
              href={`/track-quotation?ref=${encodeURIComponent(confirmation.referenceNumber)}&email=${encodeURIComponent(confirmation.email)}`}
              className={buttonVariants({ variant: 'primary', size: 'lg' })}
            >
              <Search className="h-4 w-4" />
              Track Your Quotation
            </Link>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-5 text-sm font-semibold text-emerald-800 transition-colors hover:bg-emerald-100"
            >
              <MessageCircle className="h-4 w-4" />
              Follow Up on WhatsApp
            </a>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => {
                setConfirmation(null);
                lastFingerprintRef.current = null;
                setStep(1);
                setSelectedTemplateIds(templates[0]?.id ? [templates[0].id] : []);
                setExpandedTemplateIds(templates[0]?.id ? [templates[0].id] : []);
                setAnswersByTemplate({});
                setProjectDescription('');
                setAttachmentFile(null);
              }}
            >
              New Quotation Request
            </Button>
          </div>
        </div>
      </motion.div>
    );
  }

  const progressPercent = ((step - 1) / (STEPS.length - 1)) * 100;

  return (
    <div className="space-y-6">
      {/* CINEMATIC FLOATING STEPPER BAR */}
      <div className="rounded-2xl border border-slate-200/90 bg-white/95 p-4 shadow-xl shadow-navy-950/10 backdrop-blur-md sm:p-5">
        <div className="relative">
          {/* Desktop connector bar */}
          <div className="pointer-events-none absolute left-6 right-6 top-5 hidden h-0.5 bg-slate-200 sm:block">
            <motion.div
              className="h-full bg-gradient-to-r from-royal-600 to-gold-500"
              initial={false}
              animate={{ width: `${progressPercent}%` }}
              transition={transitionTiming}
            />
          </div>

          <ol className="relative grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-4">
            {STEPS.map((s) => {
              const completed = step > s.id;
              const current = step === s.id;
              const Icon = s.icon;
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => handleStepClick(s.id)}
                    className={cn(
                      'group flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer sm:flex-col sm:items-center sm:border-transparent sm:bg-transparent sm:px-2 sm:py-0 sm:text-center',
                      current
                        ? 'border-royal-200 bg-royal-50/70 sm:bg-transparent'
                        : completed
                          ? 'border-emerald-200 bg-emerald-50/50 sm:bg-transparent'
                          : 'border-slate-100 bg-slate-50/60 sm:bg-transparent'
                    )}
                  >
                    <span
                      className={cn(
                        'relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold transition-all sm:h-10 sm:w-10',
                        current
                          ? 'bg-gradient-to-br from-royal-600 to-navy-900 text-white shadow-md shadow-royal-600/30 ring-4 ring-royal-100'
                          : completed
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : 'border border-slate-200 bg-white text-slate-400 group-hover:border-royal-300 group-hover:text-royal-600'
                      )}
                    >
                      {completed ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Icon className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 sm:mt-1.5">
                        Step {s.id}
                      </div>
                      <div
                        className={cn(
                          'text-xs font-bold leading-snug sm:text-sm',
                          current
                            ? 'text-navy-900'
                            : completed
                              ? 'text-emerald-800'
                              : 'text-slate-500'
                        )}
                      >
                        <span className="sm:hidden">{s.shortTitle}</span>
                        <span className="hidden sm:inline">{s.title}</span>
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      {/* MAIN TWO-COLUMN STUDIO LAYOUT */}
      <div className="grid items-start gap-7 lg:grid-cols-12">
        {/* Main Wizard Column */}
        <div className="lg:col-span-8">
          <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-lg shadow-navy-950/5">
            {/* Honeypot */}
            <div className="hidden" aria-hidden="true">
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>

            <div className="p-5 sm:p-8">
              <AnimatePresence>
                {formError && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    role="alert"
                    className="mb-6 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{formError}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence mode="wait">
                {/* STEP 1: SELECT ONE OR MULTIPLE SERVICES */}
                {step === 1 && (
                  <motion.div
                    key="step-1"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={transitionTiming}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                      <div>
                        <h2 className="font-display text-2xl font-extrabold tracking-tight text-navy-900 sm:text-3xl">
                          Choose your services
                        </h2>
                        <p className="mt-1.5 text-sm text-slate-600">
                          Select one service or combine multiple services (for
                          example, Website Development + DTF Printing) in a
                          single quotation.
                        </p>
                      </div>
                      <div className="shrink-0">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-royal-50 px-3.5 py-1.5 text-xs font-bold text-royal-700 ring-1 ring-royal-200">
                          <Layers className="h-3.5 w-3.5" />
                          {selectedTemplates.length}{' '}
                          {selectedTemplates.length === 1
                            ? 'Service'
                            : 'Services'}{' '}
                          Selected
                        </span>
                      </div>
                    </div>

                    {/* Category Filter Pills */}
                    {categories.length > 2 && (
                      <div className="mt-5 flex flex-wrap gap-2">
                        {categories.map((cat) => {
                          const active = categoryFilter === cat;
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => setCategoryFilter(cat)}
                              className={cn(
                                'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                                active
                                  ? 'bg-navy-900 text-white shadow-sm'
                                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-navy-900'
                              )}
                            >
                              {cat}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Dynamic Multi-Select Service Grid */}
                    <div className="mt-6 grid gap-4 sm:grid-cols-2">
                      {filteredStep1Templates.map((template) => {
                        const active = selectedTemplateIds.includes(template.id);
                        return (
                          <motion.button
                            key={template.id}
                            type="button"
                            whileHover={prefersReducedMotion ? undefined : { y: -3 }}
                            whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
                            onClick={() => toggleTemplateSelection(template)}
                            className={cn(
                              'group relative flex flex-col items-start overflow-hidden rounded-2xl border p-5 text-left transition-all cursor-pointer',
                              active
                                ? 'border-royal-600 bg-gradient-to-br from-royal-50/90 via-white to-sky-50/40 shadow-md shadow-royal-600/10 ring-2 ring-royal-600/20'
                                : 'border-slate-200 bg-white hover:border-royal-300 hover:shadow-md hover:shadow-navy-950/5'
                            )}
                          >
                            {/* Top Accent Bar on Active */}
                            <div
                              className={cn(
                                'absolute inset-x-0 top-0 h-1 transition-opacity',
                                active
                                  ? 'bg-gradient-to-r from-royal-600 via-sky-500 to-gold-500 opacity-100'
                                  : 'opacity-0'
                              )}
                            />

                            <div className="flex w-full items-start justify-between gap-2">
                              <div
                                className={cn(
                                  'flex h-11 w-11 items-center justify-center rounded-xl transition-all',
                                  active
                                    ? 'bg-gradient-to-br from-royal-600 to-navy-900 text-white shadow-md shadow-royal-600/25'
                                    : 'bg-navy-900 text-gold-400 group-hover:bg-royal-700 group-hover:text-white'
                                )}
                              >
                                <ServiceIcon
                                  name={template.icon}
                                  className="h-5 w-5"
                                />
                              </div>

                              <div className="flex items-center gap-2">
                                {template.pricing_rule?.is_enabled && (
                                  <Badge variant="gold">Instant Estimate</Badge>
                                )}
                                <span
                                  className={cn(
                                    'flex h-6 w-6 items-center justify-center rounded-full border transition-all',
                                    active
                                      ? 'border-royal-600 bg-royal-600 text-white'
                                      : 'border-slate-300 bg-white text-transparent group-hover:border-royal-400'
                                  )}
                                >
                                  <Check className="h-3.5 w-3.5" />
                                </span>
                              </div>
                            </div>

                            <div className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-royal-600">
                              {template.category_label}
                            </div>
                            <div className="mt-0.5 font-display text-base font-bold text-navy-900">
                              {template.name}
                            </div>
                            <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                              {template.description}
                            </p>

                            <div className="mt-4 flex w-full items-center justify-between border-t border-slate-100 pt-3 text-[11px] font-medium text-slate-500">
                              <span>
                                {template.questions.length} tailored{' '}
                                {template.questions.length === 1
                                  ? 'question'
                                  : 'questions'}
                              </span>
                              <span
                                className={cn(
                                  'font-semibold',
                                  active ? 'text-royal-700' : 'text-slate-400'
                                )}
                              >
                                {active ? 'Selected' : 'Click to add'}
                              </span>
                            </div>
                          </motion.button>
                        );
                      })}
                    </div>

                    {/* Selected Bundle Summary Bar */}
                    {selectedTemplates.length > 0 && (
                      <div className="mt-6 rounded-2xl border border-navy-900/10 bg-navy-950/[0.03] p-4">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          Included in your quotation brief
                        </div>
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          {selectedTemplates.map((tpl) => (
                            <span
                              key={tpl.id}
                              className="inline-flex items-center gap-1.5 rounded-full border border-royal-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy-900 shadow-2xs"
                            >
                              <ServiceIcon
                                name={tpl.icon}
                                className="h-3.5 w-3.5 text-royal-600"
                              />
                              {tpl.name}
                              {selectedTemplates.length > 1 && (
                                <button
                                  type="button"
                                  aria-label={`Remove ${tpl.name}`}
                                  onClick={() =>
                                    handleRemoveService(tpl.id, tpl.name)
                                  }
                                  className="ml-0.5 rounded-full p-0.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              )}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}

                {/* STEP 2: DYNAMIC MULTI-SERVICE SPECIFICATIONS + ADD MORE SERVICES */}
                {step === 2 && (
                  <motion.div
                    key="step-2"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={transitionTiming}
                    className="space-y-6"
                  >
                    {/* Step 2 Header + Add Service CTA */}
                    <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="inline-flex items-center gap-1.5 rounded-full bg-royal-50 px-3 py-1 text-xs font-bold text-royal-700">
                          <Sparkles className="h-3.5 w-3.5" />
                          {selectedTemplates.length === 1
                            ? 'Tailored Specifications'
                            : `${selectedTemplates.length} Combined Services`}
                        </div>
                        <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-navy-900">
                          Project Requirements
                        </h2>
                        <p className="mt-1 text-sm text-slate-600">
                          Fill in each service&apos;s specifications below, or
                          add another service to bundle everything into one
                          quotation.
                        </p>
                      </div>

                      {availableToAddTemplates.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setShowAddServiceDrawer((prev) => !prev)
                          }
                          className={cn(
                            'inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all cursor-pointer',
                            showAddServiceDrawer
                              ? 'bg-navy-900 text-white shadow-md'
                              : 'border border-royal-300 bg-royal-50 text-royal-700 hover:bg-royal-600 hover:text-white'
                          )}
                        >
                          {showAddServiceDrawer ? (
                            <>
                              <X className="h-4 w-4" />
                              Close Service Picker
                            </>
                          ) : (
                            <>
                              <Plus className="h-4 w-4" />
                              Add Another Service
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    {/* INLINE CINEMATIC "+ ADD ANOTHER SERVICE" PICKER DRAWER */}
                    <AnimatePresence>
                      {showAddServiceDrawer && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={transitionTiming}
                          className="overflow-hidden"
                        >
                          <div className="rounded-2xl border border-royal-200 bg-gradient-to-br from-navy-950 via-navy-900 to-royal-950 p-5 text-white shadow-lg">
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                              <div>
                                <div className="text-xs font-bold uppercase tracking-wider text-gold-400">
                                  Expand Your Quotation Bundle
                                </div>
                                <p className="mt-0.5 text-xs text-slate-300">
                                  Add another service (e.g., DTF Printing,
                                  Website Development, Branding) to fill its
                                  requirements right here.
                                </p>
                              </div>
                              <div className="relative w-full sm:w-56">
                                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                <input
                                  type="text"
                                  value={addServiceSearch}
                                  onChange={(e) =>
                                    setAddServiceSearch(e.target.value)
                                  }
                                  placeholder="Search services..."
                                  className="w-full rounded-lg border border-white/15 bg-white/10 py-2 pl-8 pr-3 text-xs text-white placeholder:text-slate-400 focus:border-gold-400 focus:outline-none"
                                />
                              </div>
                            </div>

                            {availableToAddTemplates.length === 0 ? (
                              <p className="mt-4 rounded-xl bg-white/5 p-3 text-xs text-slate-300">
                                {selectedTemplateIds.length >= templates.length
                                  ? 'All available JUPLEX services are already included in your quotation.'
                                  : 'No matching services found for that search.'}
                              </p>
                            ) : (
                              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                                {availableToAddTemplates.map((tpl) => (
                                  <button
                                    key={tpl.id}
                                    type="button"
                                    onClick={() =>
                                      handleAddServiceInStep2(tpl)
                                    }
                                    className="group flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-3 text-left transition-all hover:border-gold-400/60 hover:bg-white/10 cursor-pointer"
                                  >
                                    <div className="flex min-w-0 items-center gap-3">
                                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-royal-600/40 text-gold-300">
                                        <ServiceIcon
                                          name={tpl.icon}
                                          className="h-4 w-4"
                                        />
                                      </div>
                                      <div className="min-w-0">
                                        <div className="truncate text-xs font-bold text-white">
                                          {tpl.name}
                                        </div>
                                        <div className="truncate text-[11px] text-slate-400">
                                          {tpl.category_label}
                                          {tpl.pricing_rule?.is_enabled
                                            ? ' · Instant Estimate'
                                            : ''}
                                        </div>
                                      </div>
                                    </div>
                                    <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-gold-500 px-2.5 py-1 text-[11px] font-bold text-navy-950 transition-transform group-hover:scale-105">
                                      <Plus className="h-3 w-3" />
                                      Add
                                    </span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* DYNAMIC PER-SERVICE SPECIFICATION CARDS */}
                    <div className="space-y-5">
                      <AnimatePresence initial={false}>
                        {selectedTemplates.map((template, tplIdx) => {
                          const isExpanded = expandedTemplateIds.includes(
                            template.id
                          );
                          const completion = getTemplateCompletion(template);
                          const tplAnswers =
                            answersByTemplate[template.id] || {};

                          return (
                            <motion.div
                              key={template.id}
                              layout={!prefersReducedMotion}
                              initial={{ opacity: 0, y: 14 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, scale: 0.98 }}
                              transition={transitionTiming}
                              className={cn(
                                'overflow-hidden rounded-2xl border transition-shadow',
                                isExpanded
                                  ? 'border-royal-200 bg-white shadow-md shadow-royal-900/5'
                                  : 'border-slate-200 bg-slate-50/60'
                              )}
                            >
                              {/* Service Accordion Header */}
                              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-slate-50 via-white to-royal-50/40 px-4 py-4 sm:px-5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    toggleExpandTemplate(template.id)
                                  }
                                  className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                                >
                                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-navy-900 to-royal-700 text-gold-400 shadow-sm">
                                    <ServiceIcon
                                      name={template.icon}
                                      className="h-5 w-5"
                                    />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="text-[10px] font-bold uppercase tracking-wider text-royal-600">
                                        Service {tplIdx + 1} ·{' '}
                                        {template.category_label}
                                      </span>
                                      {completion.isComplete ? (
                                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                                          <Check className="h-2.5 w-2.5" />
                                          Ready
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 ring-1 ring-amber-200">
                                          {completion.missingRequiredCount}{' '}
                                          required left
                                        </span>
                                      )}
                                    </div>
                                    <h3 className="truncate font-display text-base font-extrabold text-navy-900 sm:text-lg">
                                      {template.name}
                                    </h3>
                                  </div>
                                </button>

                                <div className="flex items-center gap-1.5">
                                  {selectedTemplates.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleRemoveService(
                                          template.id,
                                          template.name
                                        )
                                      }
                                      aria-label={`Remove ${template.name}`}
                                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600 cursor-pointer"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                      <span className="hidden sm:inline">
                                        Remove
                                      </span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      toggleExpandTemplate(template.id)
                                    }
                                    aria-label={
                                      isExpanded
                                        ? `Collapse ${template.name}`
                                        : `Expand ${template.name}`
                                    }
                                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-royal-300 hover:text-royal-600 cursor-pointer"
                                  >
                                    <ChevronDown
                                      className={cn(
                                        'h-4 w-4 transition-transform duration-200',
                                        isExpanded && 'rotate-180'
                                      )}
                                    />
                                  </button>
                                </div>
                              </div>

                              {/* Service Questions Body */}
                              <AnimatePresence initial={false}>
                                {isExpanded && (
                                  <motion.div
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: 'auto' }}
                                    exit={{ opacity: 0, height: 0 }}
                                    transition={transitionTiming}
                                    className="overflow-hidden"
                                  >
                                    <div className="space-y-5 p-4 sm:p-6">
                                      {template.questions.length === 0 ? (
                                        <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                                          No extra template questions are
                                          required for {template.name}. Describe
                                          any special needs in Step 3.
                                        </p>
                                      ) : (
                                        template.questions.map((q) => {
                                          const value = tplAnswers[q.field_key];
                                          const uploadKey = `${template.id}:${q.field_key}`;

                                          return (
                                            <div key={q.id}>
                                              <label className="block text-sm font-semibold text-slate-800">
                                                {q.label}{' '}
                                                {q.is_required && (
                                                  <span className="text-red-500">
                                                    *
                                                  </span>
                                                )}
                                              </label>
                                              {q.help_text && (
                                                <p className="mt-0.5 text-xs text-slate-500">
                                                  {q.help_text}
                                                </p>
                                              )}

                                              {q.field_type === 'text' && (
                                                <input
                                                  type="text"
                                                  value={String(value ?? '')}
                                                  onChange={(e) =>
                                                    setAnswer(
                                                      template.id,
                                                      q.field_key,
                                                      e.target.value
                                                    )
                                                  }
                                                  placeholder={
                                                    q.placeholder || ''
                                                  }
                                                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm transition-all focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
                                                />
                                              )}

                                              {q.field_type === 'textarea' && (
                                                <textarea
                                                  rows={3}
                                                  value={String(value ?? '')}
                                                  onChange={(e) =>
                                                    setAnswer(
                                                      template.id,
                                                      q.field_key,
                                                      e.target.value
                                                    )
                                                  }
                                                  placeholder={
                                                    q.placeholder || ''
                                                  }
                                                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm transition-all focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
                                                />
                                              )}

                                              {q.field_type === 'number' && (
                                                <input
                                                  type="number"
                                                  min={1}
                                                  value={String(value ?? '')}
                                                  onChange={(e) =>
                                                    setAnswer(
                                                      template.id,
                                                      q.field_key,
                                                      e.target.value
                                                    )
                                                  }
                                                  placeholder={
                                                    q.placeholder || '1'
                                                  }
                                                  className="mt-2 w-full max-w-xs rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm transition-all focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
                                                />
                                              )}

                                              {q.field_type === 'date' && (
                                                <input
                                                  type="date"
                                                  value={String(value ?? '')}
                                                  onChange={(e) =>
                                                    setAnswer(
                                                      template.id,
                                                      q.field_key,
                                                      e.target.value
                                                    )
                                                  }
                                                  className="mt-2 w-full max-w-xs rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm transition-all focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
                                                />
                                              )}

                                              {q.field_type === 'select' && (
                                                <select
                                                  value={String(value ?? '')}
                                                  onChange={(e) =>
                                                    setAnswer(
                                                      template.id,
                                                      q.field_key,
                                                      e.target.value
                                                    )
                                                  }
                                                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm transition-all focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
                                                >
                                                  <option value="">
                                                    Select an option...
                                                  </option>
                                                  {q.options.map((opt) => (
                                                    <option
                                                      key={opt.value}
                                                      value={opt.value}
                                                    >
                                                      {opt.label}
                                                    </option>
                                                  ))}
                                                </select>
                                              )}

                                              {q.field_type === 'radio' && (
                                                <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
                                                  {q.options.map((opt) => {
                                                    const checked =
                                                      value === opt.value;
                                                    return (
                                                      <label
                                                        key={opt.value}
                                                        className={cn(
                                                          'flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 text-sm transition-all',
                                                          checked
                                                            ? 'border-royal-600 bg-royal-50/80 font-semibold text-navy-900 shadow-2xs ring-1 ring-royal-600/20'
                                                            : 'border-slate-200 bg-white text-slate-700 hover:border-royal-300 hover:bg-slate-50/70'
                                                        )}
                                                      >
                                                        <input
                                                          type="radio"
                                                          name={`${template.id}-${q.field_key}`}
                                                          checked={checked}
                                                          onChange={() =>
                                                            setAnswer(
                                                              template.id,
                                                              q.field_key,
                                                              opt.value
                                                            )
                                                          }
                                                          className="h-4 w-4 accent-royal-600"
                                                        />
                                                        <span>{opt.label}</span>
                                                      </label>
                                                    );
                                                  })}
                                                </div>
                                              )}

                                              {q.field_type === 'checkbox' && (
                                                <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
                                                  {q.options.map((opt) => {
                                                    const arr = Array.isArray(
                                                      value
                                                    )
                                                      ? (value as string[])
                                                      : [];
                                                    const checked =
                                                      arr.includes(opt.value);
                                                    return (
                                                      <label
                                                        key={opt.value}
                                                        className={cn(
                                                          'flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 text-sm transition-all',
                                                          checked
                                                            ? 'border-royal-600 bg-royal-50/80 font-semibold text-navy-900 shadow-2xs ring-1 ring-royal-600/20'
                                                            : 'border-slate-200 bg-white text-slate-700 hover:border-royal-300 hover:bg-slate-50/70'
                                                        )}
                                                      >
                                                        <input
                                                          type="checkbox"
                                                          checked={checked}
                                                          onChange={() =>
                                                            toggleCheckboxOption(
                                                              template.id,
                                                              q.field_key,
                                                              opt.value
                                                            )
                                                          }
                                                          className="h-4 w-4 accent-royal-600"
                                                        />
                                                        <span>{opt.label}</span>
                                                      </label>
                                                    );
                                                  })}
                                                </div>
                                              )}

                                              {q.field_type === 'file' && (
                                                <div className="mt-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/80 p-4 transition-colors hover:border-royal-400">
                                                  {value &&
                                                  typeof value === 'object' ? (
                                                    <div className="flex items-center justify-between gap-2 text-sm">
                                                      <span className="inline-flex items-center gap-2 truncate font-medium text-navy-900">
                                                        <FileText className="h-4 w-4 shrink-0 text-royal-600" />
                                                        {
                                                          (
                                                            value as {
                                                              name: string;
                                                            }
                                                          ).name
                                                        }
                                                      </span>
                                                      <button
                                                        type="button"
                                                        onClick={() =>
                                                          setAnswer(
                                                            template.id,
                                                            q.field_key,
                                                            ''
                                                          )
                                                        }
                                                        className="rounded p-1 text-slate-500 hover:bg-slate-200 cursor-pointer"
                                                      >
                                                        <X className="h-4 w-4" />
                                                      </button>
                                                    </div>
                                                  ) : (
                                                    <label className="flex cursor-pointer items-center justify-center gap-2 text-xs font-semibold text-royal-600">
                                                      {uploadingFieldKey ===
                                                      uploadKey ? (
                                                        <Loader2 className="h-4 w-4 animate-spin" />
                                                      ) : (
                                                        <Upload className="h-4 w-4" />
                                                      )}
                                                      Upload Supporting File
                                                      <input
                                                        type="file"
                                                        accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.zip"
                                                        onChange={(e) => {
                                                          const f =
                                                            e.target.files?.[0];
                                                          if (f) {
                                                            void handleQuestionFileUpload(
                                                              template.id,
                                                              q,
                                                              f
                                                            );
                                                          }
                                                          e.target.value = '';
                                                        }}
                                                        className="sr-only"
                                                      />
                                                    </label>
                                                  )}
                                                </div>
                                              )}
                                            </div>
                                          );
                                        })
                                      )}
                                    </div>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </motion.div>
                          );
                        })}
                      </AnimatePresence>
                    </div>

                    {/* BOTTOM DASHED "+ ADD ANOTHER SERVICE" ACTION CARD */}
                    {availableToAddTemplates.length > 0 &&
                      !showAddServiceDrawer && (
                        <button
                          type="button"
                          onClick={() => setShowAddServiceDrawer(true)}
                          className="group flex w-full items-center justify-between gap-4 rounded-2xl border-2 border-dashed border-royal-200 bg-royal-50/40 p-5 text-left transition-all hover:border-royal-500 hover:bg-royal-50/80 cursor-pointer"
                        >
                          <div className="flex items-center gap-3.5">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-royal-600 shadow-xs ring-1 ring-royal-200 transition-transform group-hover:scale-105 group-hover:bg-royal-600 group-hover:text-white">
                              <Plus className="h-5 w-5" />
                            </div>
                            <div>
                              <div className="font-display text-sm font-bold text-navy-900 sm:text-base">
                                Need another service in this same project?
                              </div>
                              <p className="mt-0.5 text-xs text-slate-600">
                                Add DTF printing, branding, website development,
                                or IT support and fill its requirements right
                                here.
                              </p>
                            </div>
                          </div>
                          <span className="hidden shrink-0 rounded-xl bg-royal-600 px-3.5 py-2 text-xs font-bold text-white transition-colors group-hover:bg-royal-700 sm:inline-flex">
                            Add Service
                          </span>
                        </button>
                      )}
                  </motion.div>
                )}

                {/* STEP 3: CONTACT DETAILS, DESCRIPTION & FILE ATTACHMENT */}
                {step === 3 && (
                  <motion.div
                    key="step-3"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={transitionTiming}
                    className="space-y-5"
                  >
                    <div className="border-b border-slate-100 pb-4">
                      <h2 className="font-display text-2xl font-extrabold tracking-tight text-navy-900">
                        Your Contact &amp; Project Details
                      </h2>
                      <p className="mt-1 text-sm text-slate-600">
                        Your email is used to send your 6-digit verification
                        code when tracking your quotation online.
                      </p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-sm font-semibold text-slate-800">
                          Full Name <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Your full name"
                          className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-slate-800">
                          Company / Organisation{' '}
                          <span className="font-normal text-slate-400">
                            (Optional)
                          </span>
                        </label>
                        <input
                          type="text"
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                          placeholder="Business or institution"
                          className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-sm font-semibold text-slate-800">
                          Email Address <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="name@company.com"
                          className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-slate-800">
                          Phone Number <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+234 800 000 0000"
                          className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-3">
                      <div>
                        <label className="block text-sm font-semibold text-slate-800">
                          Budget Range (Optional)
                        </label>
                        <select
                          value={estimatedBudget}
                          onChange={(e) => setEstimatedBudget(e.target.value)}
                          className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
                        >
                          <option value="">Select range</option>
                          {BUDGET_OPTIONS.map((b) => (
                            <option key={b} value={b}>
                              {b}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-slate-800">
                          Preferred Contact
                        </label>
                        <select
                          value={preferredContactMethod}
                          onChange={(e) =>
                            setPreferredContactMethod(
                              e.target.value as 'phone' | 'whatsapp' | 'email'
                            )
                          }
                          className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
                        >
                          <option value="phone">Phone Call</option>
                          <option value="whatsapp">WhatsApp</option>
                          <option value="email">Email</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-slate-800">
                          Target Date (Optional)
                        </label>
                        <input
                          type="date"
                          value={preferredCompletionDate}
                          onChange={(e) =>
                            setPreferredCompletionDate(e.target.value)
                          }
                          className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-slate-800">
                        Project Description &amp; Notes{' '}
                        <span className="text-red-500">*</span>
                      </label>
                      <textarea
                        rows={4}
                        value={projectDescription}
                        onChange={(e) => setProjectDescription(e.target.value)}
                        placeholder="Share any additional technical context, delivery location in Abuja, or how your selected services connect together..."
                        className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-royal-600 focus:outline-none focus:ring-2 focus:ring-royal-600/20"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-slate-800">
                        Attach Brief / Artwork{' '}
                        <span className="font-normal text-slate-400">
                          (Optional, max 10 MB)
                        </span>
                      </label>
                      <div className="mt-1.5 rounded-2xl border border-dashed border-slate-300 bg-slate-50/80 p-5 transition-colors hover:border-royal-400">
                        {attachmentFile ? (
                          <div className="flex items-center justify-between gap-2 text-sm">
                            <span className="inline-flex items-center gap-2 truncate font-medium text-navy-900">
                              <FileText className="h-4 w-4 shrink-0 text-royal-600" />
                              {attachmentFile.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setAttachmentFile(null);
                                if (fileInputRef.current)
                                  fileInputRef.current.value = '';
                              }}
                              className="rounded p-1 text-slate-500 hover:bg-slate-200 cursor-pointer"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        ) : (
                          <label className="flex cursor-pointer items-center justify-center gap-2 text-xs font-semibold text-royal-600">
                            <Upload className="h-4 w-4" />
                            Choose PDF, Image, Word Document, or ZIP
                            <input
                              ref={fileInputRef}
                              type="file"
                              accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.zip"
                              onChange={(e) => {
                                setAttachmentError(null);
                                const f = e.target.files?.[0];
                                if (!f) return;
                                if (
                                  !ALLOWED_QUOTE_ATTACHMENT_TYPES.includes(
                                    f.type
                                  )
                                ) {
                                  setAttachmentError('Unsupported file format.');
                                  return;
                                }
                                if (f.size > MAX_QUOTE_ATTACHMENT_BYTES) {
                                  setAttachmentError('File exceeds 10 MB.');
                                  return;
                                }
                                setAttachmentFile(f);
                              }}
                              className="sr-only"
                            />
                          </label>
                        )}
                      </div>
                      {attachmentError && (
                        <p className="mt-1 text-xs text-red-600">
                          {attachmentError}
                        </p>
                      )}
                    </div>
                  </motion.div>
                )}

                {/* STEP 4: GROUPED MULTI-SERVICE REVIEW & SUBMIT */}
                {step === 4 && (
                  <motion.div
                    key="step-4"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={transitionTiming}
                    className="space-y-6"
                  >
                    <div className="border-b border-slate-100 pb-4">
                      <h2 className="font-display text-2xl font-extrabold tracking-tight text-navy-900">
                        Review Your Quotation Request
                      </h2>
                      <p className="mt-1 text-sm text-slate-600">
                        Confirm every detail below. Submitting generates a
                        unique reference number for live progress tracking.
                      </p>
                    </div>

                    <div className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-5 text-sm sm:grid-cols-2">
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Services Included ({selectedTemplates.length})
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {selectedTemplates.map((t) => (
                            <span
                              key={t.id}
                              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-navy-900 ring-1 ring-slate-200"
                            >
                              {t.name}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Contact Person
                        </div>
                        <div className="mt-1 font-bold text-navy-900">
                          {fullName}
                          {companyName ? ` (${companyName})` : ''}
                        </div>
                        <div className="break-all text-xs text-slate-600">
                          {email} &middot; {phone}
                        </div>
                      </div>
                    </div>

                    {/* Grouped Per-Service Specifications */}
                    <div className="space-y-4">
                      {selectedTemplates.map((tpl) => {
                        const ans = answersByTemplate[tpl.id] || {};
                        const answeredQs = tpl.questions.filter((q) =>
                          isQuestionAnswered(q, ans[q.field_key])
                        );
                        if (answeredQs.length === 0) return null;

                        return (
                          <div
                            key={tpl.id}
                            className="rounded-2xl border border-slate-200 bg-white p-5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5">
                                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-900 text-gold-400">
                                  <ServiceIcon
                                    name={tpl.icon}
                                    className="h-4 w-4"
                                  />
                                </div>
                                <div>
                                  <h3 className="font-display text-sm font-bold text-navy-900">
                                    {tpl.name}
                                  </h3>
                                  <div className="text-[11px] text-slate-500">
                                    {tpl.category_label}
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setExpandedTemplateIds([tpl.id]);
                                  setStep(2);
                                }}
                                className="text-xs font-semibold text-royal-600 hover:underline cursor-pointer"
                              >
                                Edit
                              </button>
                            </div>
                            <dl className="mt-3 divide-y divide-slate-100 text-sm">
                              {answeredQs.map((q) => {
                                const val = ans[q.field_key];
                                const display = Array.isArray(val)
                                  ? val.join(', ')
                                  : typeof val === 'object'
                                    ? (val as { name?: string }).name ||
                                      'Attached file'
                                    : String(val);
                                return (
                                  <div
                                    key={q.id}
                                    className="flex flex-wrap justify-between gap-2 py-2"
                                  >
                                    <dt className="text-slate-500">
                                      {q.label}
                                    </dt>
                                    <dd className="font-semibold text-navy-900">
                                      {display}
                                    </dd>
                                  </div>
                                );
                              })}
                            </dl>
                          </div>
                        );
                      })}
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm">
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Project Description
                        </div>
                        <button
                          type="button"
                          onClick={() => setStep(3)}
                          className="text-xs font-semibold text-royal-600 hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-slate-700">
                        {projectDescription}
                      </p>
                      {attachmentFile && (
                        <div className="mt-3 inline-flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-xs font-medium text-navy-900">
                          <FileText className="h-3.5 w-3.5 text-royal-600" />
                          Attached: {attachmentFile.name}
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Footer Navigation Buttons */}
              <div className="mt-8 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
                {step > 1 ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setFormError(null);
                      setStep((s) => Math.max(1, s - 1));
                    }}
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </Button>
                ) : (
                  <span className="hidden sm:block" />
                )}

                {step < 4 ? (
                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    onClick={handleNext}
                    className="w-full sm:w-auto"
                  >
                    {step === 1 && selectedTemplates.length > 1
                      ? `Continue with ${selectedTemplates.length} Services`
                      : 'Continue'}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    disabled={submitting}
                    onClick={handleSubmit}
                    className="w-full sm:w-auto"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Submitting Request...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        Submit Quotation Request
                      </>
                    )}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* STICKY DYNAMIC SCOPE & COMBINED ESTIMATE SIDEBAR */}
        <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-4">
          {/* Selected Services Live Scope Card */}
          <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-md shadow-navy-950/5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-navy-900">
                <Layers className="h-4 w-4 text-royal-600" />
                Your Quote Scope
              </div>
              <Badge variant="royal">{selectedTemplates.length}</Badge>
            </div>

            <ul className="mt-4 space-y-2.5">
              {selectedTemplates.map((tpl) => {
                const comp = getTemplateCompletion(tpl);
                return (
                  <li
                    key={tpl.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setStep(2);
                        setExpandedTemplateIds((prev) =>
                          prev.includes(tpl.id) ? prev : [...prev, tpl.id]
                        );
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                    >
                      <span
                        className={cn(
                          'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
                          comp.isComplete
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-royal-100 text-royal-700'
                        )}
                      >
                        <ServiceIcon name={tpl.icon} className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-navy-900">
                          {tpl.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {comp.isComplete
                            ? 'Specifications ready'
                            : `${comp.missingRequiredCount} required remaining`}
                        </div>
                      </div>
                    </button>

                    {selectedTemplates.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Remove ${tpl.name}`}
                        onClick={() => handleRemoveService(tpl.id, tpl.name)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>

            {availableToAddTemplates.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setStep(2);
                  setShowAddServiceDrawer(true);
                }}
                className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-royal-300 bg-royal-50/50 px-3 py-2 text-xs font-bold text-royal-700 transition-colors hover:bg-royal-100/70 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Another Service
              </button>
            )}
          </div>

          {/* Live Combined Estimate Card */}
          {combinedEstimate ? (
            <div className="relative overflow-hidden rounded-3xl border border-royal-400/30 bg-gradient-to-br from-navy-950 via-navy-900 to-royal-900 p-6 text-white shadow-xl shadow-navy-950/20">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-gold-500/20 blur-2xl"
              />
              <div className="relative">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gold-400">
                    <Calculator className="h-4 w-4" />
                    {combinedEstimate.perService.length > 1
                      ? 'Combined Estimate'
                      : 'Automated Estimate'}
                  </span>
                  <Badge variant="gold">Indicative</Badge>
                </div>

                <div className="mt-4">
                  <div className="text-xs text-slate-300">
                    Estimated NGN Range
                  </div>
                  <div className="mt-1 font-mono text-2xl font-extrabold tracking-tight text-white">
                    {formatNGN(combinedEstimate.minEstimate)} –{' '}
                    {formatNGN(combinedEstimate.maxEstimate)}
                  </div>
                </div>

                {/* Per-service breakdown */}
                <div className="mt-4 space-y-3 border-t border-white/10 pt-4 text-xs">
                  {combinedEstimate.perService.map(({ template, estimate }) => (
                    <div key={template.id} className="space-y-1">
                      {combinedEstimate.perService.length > 1 && (
                        <div className="font-semibold text-gold-300">
                          {template.name}
                        </div>
                      )}
                      {estimate.breakdown.map((line, idx) => (
                        <div
                          key={idx}
                          className="flex justify-between gap-2 text-slate-300"
                        >
                          <span className="capitalize">{line.label}</span>
                          <span className="font-mono text-white">
                            {line.amount < 0 ? '-' : ''}
                            {formatNGN(Math.abs(line.amount))}
                          </span>
                        </div>
                      ))}
                    </div>
                  ))}
                  {combinedEstimate.unpricedCount > 0 && (
                    <div className="rounded-lg bg-white/10 px-3 py-2 text-[11px] text-amber-200">
                      + {combinedEstimate.unpricedCount} custom-quoted{' '}
                      {combinedEstimate.unpricedCount === 1
                        ? 'service'
                        : 'services'}{' '}
                      will be priced by our Abuja specialists after review.
                    </div>
                  )}
                </div>

                <p className="mt-4 rounded-xl bg-white/10 p-3 text-[11px] leading-relaxed text-slate-200">
                  Indicative estimate based on your current selections. Official
                  itemised NGN pricing is issued after JUPLEX specialist review.
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-md shadow-navy-950/5">
              <h3 className="font-display text-base font-bold text-navy-900">
                Tailored Engineering &amp; Print Quoting
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                Every quotation is reviewed by JUPLEX specialists in Abuja to
                provide accurate, itemised NGN pricing across all services in
                your brief.
              </p>
            </div>
          )}

          {/* Private & Trackable Info Card */}
          <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-md shadow-navy-950/5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-royal-600">
              <ShieldCheck className="h-4 w-4" />
              Private &amp; Trackable
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Receive a unique reference (
              <code className="font-mono font-semibold text-navy-900">
                JX-QT-...
              </code>
              ) to follow live status updates, view your official PDF quotation,
              and accept or decline online.
            </p>
            <Link
              href="/track-quotation"
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-royal-600 hover:underline"
            >
              Already have a reference number? Track here
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
