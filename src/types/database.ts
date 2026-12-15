export type UserRole = 'admin' | 'editor' | 'viewer';

export type ServiceCategory =
  | 'Technology & IT Services'
  | 'Graphics & Multimedia'
  | 'Printing & Customisation'
  | 'Digital Development';

export const SERVICE_CATEGORIES: ServiceCategory[] = [
  'Technology & IT Services',
  'Graphics & Multimedia',
  'Printing & Customisation',
  'Digital Development',
];

export type EnquiryStatus = 'new' | 'in_progress' | 'resolved' | 'closed';
export type QuoteStatus = 'pending' | 'reviewed' | 'quoted' | 'accepted' | 'rejected';

export type TrackingStatus =
  | 'submitted'
  | 'under_review'
  | 'awaiting_information'
  | 'preparing_quotation'
  | 'quotation_sent'
  | 'accepted'
  | 'rejected'
  | 'expired'
  | 'completed';

export const TRACKING_STATUS_LIST: TrackingStatus[] = [
  'submitted',
  'under_review',
  'awaiting_information',
  'preparing_quotation',
  'quotation_sent',
  'accepted',
  'rejected',
  'expired',
  'completed',
];

export const TRACKING_STATUS_LABELS: Record<TrackingStatus, string> = {
  submitted: 'Submitted',
  under_review: 'Under Review',
  awaiting_information: 'Awaiting Information',
  preparing_quotation: 'Preparing Quotation',
  quotation_sent: 'Quotation Sent',
  accepted: 'Accepted',
  rejected: 'Rejected',
  expired: 'Expired',
  completed: 'Completed',
};

export interface ServiceCategoryRecord {
  id: string;
  name: string;
  slug: string;
  short_description: string;
  image_url: string | null;
  icon: string;
  display_order: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface ServiceProcessStep {
  title: string;
  description: string;
}

export interface ServiceFaq {
  question: string;
  answer: string;
}
export type ContactMethod = 'phone' | 'whatsapp' | 'email';

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Service {
  id: string;
  title: string;
  slug: string;
  category: ServiceCategory;
  category_id: string | null;
  short_description: string;
  full_description: string;
  image_url: string | null;
  icon: string;
  features: string[];
  benefits: string[];
  use_cases: string[];
  process_steps: ServiceProcessStep[];
  gallery: string[];
  faqs: ServiceFaq[];
  keywords: string[];
  synonyms: string[];
  is_featured: boolean;
  is_published: boolean;
  display_order: number;
  seo_title: string | null;
  seo_description: string | null;
  created_at: string;
  updated_at: string;
}

export interface Project {
  id: string;
  title: string;
  slug: string;
  category: ServiceCategory;
  description: string;
  cover_image: string | null;
  gallery: string[];
  completion_date: string | null;
  is_sample: boolean;
  is_featured: boolean;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface Enquiry {
  id: string;
  reference_number: string;
  full_name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  status: EnquiryStatus;
  internal_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface QuoteRequest {
  id: string;
  reference_number: string;
  full_name: string;
  company_name: string | null;
  email: string;
  phone: string;
  service_id: string | null;
  template_id: string | null;
  service_name: string | null;
  project_description: string;
  estimated_budget: string | null;
  preferred_contact_method: ContactMethod;
  preferred_completion_date: string | null;
  attachment_path: string | null;
  attachment_name: string | null;
  status: QuoteStatus;
  tracking_status: TrackingStatus;
  quoted_amount: number | null;
  estimated_price_min: number | null;
  estimated_price_max: number | null;
  estimated_price_breakdown: PricingBreakdownItem[] | null;
  valid_until: string | null;
  customer_id?: string | null;
  terms_and_conditions?: string | null;
  payment_instructions?: string | null;
  is_cancelled?: boolean;
  customer_visible_update: string | null;
  approved_at: string | null;
  approved_by: string | null;
  customer_decision: 'accepted' | 'declined' | null;
  customer_decision_at: string | null;
  customer_decision_note: string | null;
  internal_notes: string | null;
  created_at: string;
  updated_at: string;
}

export type QuotationQuestionType =
  | 'text'
  | 'textarea'
  | 'select'
  | 'radio'
  | 'checkbox'
  | 'number'
  | 'date'
  | 'file';

export interface QuotationQuestionOption {
  label: string;
  value: string;
}

export interface QuotationFormQuestion {
  id: string;
  template_id: string;
  field_key: string;
  label: string;
  field_type: QuotationQuestionType;
  placeholder: string | null;
  help_text: string | null;
  options: QuotationQuestionOption[];
  is_required: boolean;
  display_order: number;
}

export interface QuantityDiscountTier {
  min_qty: number;
  discount_percent: number;
}

export interface QuotationPricingRule {
  id: string;
  template_id: string;
  service_id: string | null;
  is_enabled: boolean;
  currency: string;
  base_price: number;
  minimum_charge: number;
  quantity_field_key: string | null;
  unit_price: number;
  option_modifiers: Record<string, Record<string, number>>;
  quantity_discounts: QuantityDiscountTier[];
  formula_notes: string | null;
  updated_at: string;
}

export interface QuotationFormTemplate {
  id: string;
  name: string;
  slug: string;
  service_id: string | null;
  category_label: string;
  description: string;
  icon: string;
  is_active: boolean;
  display_order: number;
  questions: QuotationFormQuestion[];
  pricing_rule: QuotationPricingRule | null;
}

export interface PricingBreakdownItem {
  label: string;
  amount: number;
}

export interface PricingEstimateResult {
  currency: string;
  subtotal: number;
  discountPercent: number;
  discountAmount: number;
  estimatedTotal: number;
  minEstimate: number;
  maxEstimate: number;
  breakdown: PricingBreakdownItem[];
  notes: string | null;
}

export interface QuoteRequestAnswer {
  id?: string;
  field_key: string;
  question_label: string;
  answer_value: unknown;
}

export interface QuoteStatusHistoryEntry {
  id: string;
  status: TrackingStatus;
  public_message: string | null;
  internal_note?: string | null;
  actor_type: 'system' | 'admin' | 'customer';
  created_at: string;
}

export interface QuotationDocument {
  id: string;
  document_type: 'official_quotation' | 'customer_attachment' | 'supporting_document';
  file_name: string;
  storage_bucket: string;
  storage_path: string;
  mime_type: string | null;
  is_customer_visible?: boolean;
  created_at: string;
}

export interface VerifiedQuotationPayload {
  quote: {
    id: string;
    reference_number: string;
    full_name: string;
    company_name: string | null;
    email: string;
    phone: string;
    service_name: string | null;
    project_description: string;
    estimated_budget: string | null;
    preferred_contact_method: ContactMethod;
    preferred_completion_date: string | null;
    tracking_status: TrackingStatus;
    estimated_price_min: number | null;
    estimated_price_max: number | null;
    estimated_price_breakdown: PricingBreakdownItem[] | null;
    approved_amount: number | null;
    valid_until: string | null;
    customer_visible_update: string | null;
    approved_at: string | null;
    customer_decision: 'accepted' | 'declined' | null;
    customer_decision_at: string | null;
    customer_decision_note: string | null;
    created_at: string;
    updated_at: string;
  };
  timeline: QuoteStatusHistoryEntry[];
  documents: QuotationDocument[];
  answers: QuoteRequestAnswer[];
}

export interface Testimonial {
  id: string;
  customer_name: string;
  company_name: string | null;
  testimonial: string;
  rating: number;
  image_url: string | null;
  service_name?: string | null;
  review_id?: string | null;
  is_featured?: boolean;
  is_published: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface AdminActivityLog {
  id: string;
  actor_id: string | null;
  actor_email: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  summary: string;
  created_at: string;
}

export interface CompanyInfoSettings {
  company_name: string;
  short_name: string;
  tagline: string;
  logo_url: string;
  about_image_url?: string;
  phone_primary: string;
  phone_secondary: string;
  email: string;
  whatsapp_number: string;
  address: string;
  city: string;
  working_hours: string;
}

export interface SocialLinksSettings {
  facebook: string;
  instagram: string;
  linkedin: string;
  twitter: string;
}

export interface FooterInfoSettings {
  description: string;
  copyright: string;
}

export interface SeoDefaultsSettings {
  default_title: string;
  default_description: string;
  keywords: string;
}

export interface SiteSettings {
  company_info: CompanyInfoSettings;
  social_links: SocialLinksSettings;
  footer_info: FooterInfoSettings;
  seo_defaults: SeoDefaultsSettings;
}

export type SlideTransitionStyle =
  | 'crossfade'
  | 'slide'
  | 'zoom'
  | 'cinematic'
  | 'ken-burns';

export type SlideTransitionOverride = 'inherit' | SlideTransitionStyle;
export type ImageFitMode = 'cover' | 'contain';
export type OverlayStyle = 'none' | 'light' | 'dark' | 'gradient';
export type TextAlignment = 'left' | 'center' | 'right';

export interface HeroSlide {
  id: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  image_url: string;
  mobile_image_url: string | null;
  storage_path: string | null;
  mobile_storage_path: string | null;
  alt_text: string;
  button_text: string | null;
  button_url: string | null;
  transition_style: SlideTransitionOverride;
  image_fit: ImageFitMode;
  image_position: string;
  tablet_image_position: string | null;
  mobile_image_position: string | null;
  overlay_style: OverlayStyle;
  overlay_opacity: number;
  text_alignment: TextAlignment;
  show_title: boolean;
  show_description: boolean;
  show_button: boolean;
  is_featured: boolean;
  display_order: number;
  is_active: boolean;
  is_published: boolean;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface HeroSlideshowSettings {
  id: string;
  singleton_key: 'default';
  slideshow_enabled: boolean;
  autoplay_enabled: boolean;
  default_slide_duration: number;
  transition_duration: number;
  default_transition: SlideTransitionStyle;
  default_image_fit: ImageFitMode;
  default_image_position: string;
  default_overlay_style: OverlayStyle;
  default_overlay_opacity: number;
  show_navigation: boolean;
  show_indicators: boolean;
  pause_on_hover: boolean;
  pause_when_hidden: boolean;
  enable_ken_burns: boolean;
  respect_reduced_motion: boolean;
  show_titles: boolean;
  show_descriptions: boolean;
  show_buttons: boolean;
  text_alignment: TextAlignment;
  desktop_image_fit: ImageFitMode;
  tablet_image_fit: ImageFitMode;
  mobile_image_fit: ImageFitMode;
  updated_at: string;
}

// Customer Lifecycle, Projects, Reviews & Resend Automation Types
export type ClientProjectStatus =
  | 'confirmed'
  | 'in_progress'
  | 'awaiting_client'
  | 'delayed'
  | 'on_hold'
  | 'completed'
  | 'cancelled';

export const CLIENT_PROJECT_STATUS_LABELS: Record<ClientProjectStatus, string> =
  {
    confirmed: 'Confirmed',
    in_progress: 'In Progress',
    awaiting_client: 'Action Required',
    delayed: 'Delayed',
    on_hold: 'On Hold',
    completed: 'Completed',
    cancelled: 'Cancelled',
  };

export type MilestoneStatus =
  | 'pending'
  | 'in_progress'
  | 'completed'
  | 'delayed'
  | 'on_hold';

export const MILESTONE_STATUS_LABELS: Record<MilestoneStatus, string> = {
  pending: 'Pending',
  in_progress: 'In Progress',
  completed: 'Completed',
  delayed: 'Delayed',
  on_hold: 'On Hold',
};

export type ReviewStatus =
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'private_feedback'
  | 'clarification_requested';

export type EmailDeliveryStatus =
  | 'pending'
  | 'processing'
  | 'sent'
  | 'delivered'
  | 'failed'
  | 'bounced'
  | 'skipped';

export interface CustomerRecord {
  id: string;
  auth_user_id: string | null;
  email: string;
  full_name: string;
  phone: string | null;
  company_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface ClientProject {
  id: string;
  project_reference: string;
  quote_request_id: string | null;
  customer_id: string;
  title: string;
  service_name: string;
  status: ClientProjectStatus;
  start_date: string | null;
  target_completion_date: string | null;
  completed_at: string | null;
  customer_visible_summary: string | null;
  internal_notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectMilestone {
  id: string;
  project_id: string;
  title: string;
  description: string | null;
  status: MilestoneStatus;
  progress_weight: number;
  start_date: string | null;
  target_date: string | null;
  completed_at: string | null;
  display_order: number;
  is_customer_visible: boolean;
  customer_update: string | null;
  internal_notes: string | null;
  attachment_path: string | null;
  attachment_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface CustomerMessage {
  id: string;
  customer_id: string | null;
  quote_request_id: string | null;
  project_id: string | null;
  sender_type: 'customer' | 'admin' | 'system';
  sender_name: string;
  sender_id: string | null;
  body: string;
  is_internal: boolean;
  created_at: string;
}

export interface NotificationPreferences {
  milestone_notifications: boolean;
  project_updates: boolean;
  review_reminders: boolean;
  marketing_emails: boolean;
}

export interface CustomerReview {
  id: string;
  project_id: string;
  quote_request_id: string | null;
  customer_id: string;
  service_name: string;
  rating: number;
  testimonial: string;
  additional_feedback: string | null;
  display_name: string;
  company_name: string | null;
  avatar_url: string | null;
  publication_consent: boolean;
  status: ReviewStatus;
  is_featured: boolean;
  published_testimonial_id: string | null;
  moderation_notes: string | null;
  moderated_by: string | null;
  moderated_at: string | null;
  moderation_history: Array<{
    action: string;
    status: string;
    note?: string;
    actor?: string;
    at: string;
  }>;
  created_at: string;
  updated_at: string;
}

export interface EmailTemplateRecord {
  id: string;
  template_key: string;
  category: 'quotation' | 'project' | 'review' | 'security';
  name: string;
  subject_template: string;
  description: string | null;
  is_essential: boolean;
  is_enabled: boolean;
  updated_at: string;
}

export interface EmailNotificationRecord {
  id: string;
  idempotency_key: string | null;
  customer_id: string | null;
  quote_request_id: string | null;
  project_id: string | null;
  event_type: string;
  template_key: string;
  recipient_email: string;
  subject: string;
  payload: Record<string, unknown>;
  status: EmailDeliveryStatus;
  resend_email_id: string | null;
  attempt_count: number;
  max_attempts: number;
  last_error: string | null;
  next_retry_at: string | null;
  sent_at: string | null;
  delivered_at: string | null;
  bounced_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface VerifiedCustomerPortalPayload extends VerifiedQuotationPayload {
  quote: VerifiedQuotationPayload['quote'] & {
    customer_id?: string | null;
    is_cancelled?: boolean;
    terms_and_conditions?: string | null;
    payment_instructions?: string | null;
  };
  customer: {
    id: string;
    full_name: string;
    email: string;
    phone: string | null;
    company_name: string | null;
    created_at: string;
  } | null;
  project: {
    id: string;
    project_reference: string;
    title: string;
    service_name: string;
    status: ClientProjectStatus;
    start_date: string | null;
    target_completion_date: string | null;
    completed_at: string | null;
    customer_visible_summary: string | null;
    progress_percent: number;
    total_weight: number;
    completed_weight: number;
    created_at: string;
    updated_at: string;
  } | null;
  milestones: Array<{
    id: string;
    title: string;
    description: string | null;
    status: MilestoneStatus;
    progress_weight: number;
    start_date: string | null;
    target_date: string | null;
    completed_at: string | null;
    display_order: number;
    customer_update: string | null;
    attachment_name: string | null;
  }>;
  messages: Array<{
    id: string;
    sender_type: 'customer' | 'admin' | 'system';
    sender_name: string;
    body: string;
    created_at: string;
  }>;
  preferences: NotificationPreferences;
  review: {
    id: string;
    rating: number;
    testimonial: string;
    display_name: string;
    company_name: string | null;
    publication_consent: boolean;
    status: ReviewStatus;
    created_at: string;
  } | null;
  review_eligible: boolean;
  has_active_review_invite: boolean;
}
