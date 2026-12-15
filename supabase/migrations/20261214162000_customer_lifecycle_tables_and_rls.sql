-- JUPLEX Engineering Technologies — Complete Customer Lifecycle, Projects, Resend Outbox & Reviews
-- Migration 008: Core Lifecycle Tables, Constraints, Triggers, Indexes, RLS, Storage & Email Template Catalog
-- Preserves all 18 existing tables (including portfolio public.projects) with zero destructive operations.

CREATE SEQUENCE IF NOT EXISTS public.client_project_ref_seq START 1001;

-- 1. Customers (source of truth for customer records; supports optional future auth_user_id linking)
CREATE TABLE IF NOT EXISTS public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  email text NOT NULL UNIQUE CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' AND char_length(email) <= 180),
  full_name text NOT NULL CHECK (char_length(trim(full_name)) >= 2 AND char_length(full_name) <= 120),
  phone text,
  company_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_customers_email_lower ON public.customers(lower(email));
CREATE INDEX IF NOT EXISTS idx_customers_auth_user ON public.customers(auth_user_id) WHERE auth_user_id IS NOT NULL;

CREATE OR REPLACE TRIGGER set_customers_updated_at
  BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 2. Notification Preferences (per customer; separates optional communications from essential transactional emails)
CREATE TABLE IF NOT EXISTS public.notification_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL UNIQUE REFERENCES public.customers(id) ON DELETE CASCADE,
  milestone_notifications boolean NOT NULL DEFAULT true,
  project_updates boolean NOT NULL DEFAULT true,
  review_reminders boolean NOT NULL DEFAULT true,
  marketing_emails boolean NOT NULL DEFAULT false,
  unsubscribe_token text NOT NULL UNIQUE DEFAULT encode(extensions.gen_random_bytes(24), 'hex'),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notif_prefs_customer ON public.notification_preferences(customer_id);

CREATE OR REPLACE TRIGGER set_notification_preferences_updated_at
  BEFORE UPDATE ON public.notification_preferences
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 3. Extend quote_requests with customer_id, terms, payment info & cancellation flag
ALTER TABLE public.quote_requests
  ADD COLUMN IF NOT EXISTS customer_id uuid REFERENCES public.customers(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS terms_and_conditions text,
  ADD COLUMN IF NOT EXISTS payment_instructions text,
  ADD COLUMN IF NOT EXISTS is_cancelled boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_quote_requests_customer ON public.quote_requests(customer_id);

-- Auto-upsert customer & default preferences whenever a quotation is inserted
CREATE OR REPLACE FUNCTION public.sync_customer_on_quote_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_customer_id uuid;
  v_norm_email text;
BEGIN
  v_norm_email := lower(trim(NEW.email));

  INSERT INTO public.customers (email, full_name, phone, company_name)
  VALUES (
    v_norm_email,
    trim(NEW.full_name),
    NULLIF(trim(COALESCE(NEW.phone, '')), ''),
    NULLIF(trim(COALESCE(NEW.company_name, '')), '')
  )
  ON CONFLICT (email) DO UPDATE SET
    full_name = COALESCE(NULLIF(trim(EXCLUDED.full_name), ''), public.customers.full_name),
    phone = COALESCE(NULLIF(trim(EXCLUDED.phone), ''), public.customers.phone),
    company_name = COALESCE(NULLIF(trim(EXCLUDED.company_name), ''), public.customers.company_name),
    updated_at = now()
  RETURNING id INTO v_customer_id;

  INSERT INTO public.notification_preferences (customer_id)
  VALUES (v_customer_id)
  ON CONFLICT (customer_id) DO NOTHING;

  NEW.customer_id := v_customer_id;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER trg_sync_customer_on_quote_insert
  BEFORE INSERT ON public.quote_requests
  FOR EACH ROW EXECUTE FUNCTION public.sync_customer_on_quote_insert();

-- Backfill customers & notification_preferences for existing quote_requests
INSERT INTO public.customers (email, full_name, phone, company_name, created_at)
SELECT DISTINCT ON (lower(trim(email)))
  lower(trim(email)),
  trim(full_name),
  NULLIF(trim(COALESCE(phone, '')), ''),
  NULLIF(trim(COALESCE(company_name, '')), ''),
  created_at
FROM public.quote_requests
ORDER BY lower(trim(email)), created_at DESC
ON CONFLICT (email) DO NOTHING;

INSERT INTO public.notification_preferences (customer_id)
SELECT id FROM public.customers
ON CONFLICT (customer_id) DO NOTHING;

UPDATE public.quote_requests qr
SET customer_id = c.id
FROM public.customers c
WHERE qr.customer_id IS NULL AND lower(trim(qr.email)) = c.email;

-- 4. Client Execution Projects (separate from public portfolio showcase `public.projects`)
CREATE TABLE IF NOT EXISTS public.client_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_reference text NOT NULL UNIQUE,
  quote_request_id uuid UNIQUE REFERENCES public.quote_requests(id) ON DELETE SET NULL,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) >= 2 AND char_length(title) <= 200),
  service_name text NOT NULL,
  status text NOT NULL DEFAULT 'confirmed' CHECK (
    status IN ('confirmed', 'in_progress', 'awaiting_client', 'delayed', 'on_hold', 'completed', 'cancelled')
  ),
  start_date date,
  target_completion_date date,
  completed_at timestamptz,
  customer_visible_summary text,
  internal_notes text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_client_projects_customer ON public.client_projects(customer_id);
CREATE INDEX IF NOT EXISTS idx_client_projects_quote ON public.client_projects(quote_request_id);
CREATE INDEX IF NOT EXISTS idx_client_projects_status ON public.client_projects(status, created_at DESC);

CREATE OR REPLACE FUNCTION public.assign_client_project_reference()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_candidate text;
  v_digits text;
  v_attempt integer := 0;
BEGIN
  IF NEW.project_reference IS NULL OR trim(NEW.project_reference) = '' THEN
    LOOP
      v_attempt := v_attempt + 1;
      v_digits := lpad(
        ((get_byte(extensions.gen_random_bytes(4), 0)::bigint * 16777216
          + get_byte(extensions.gen_random_bytes(4), 1)::bigint * 65536
          + get_byte(extensions.gen_random_bytes(4), 2)::bigint * 256
          + get_byte(extensions.gen_random_bytes(4), 3)::bigint) % 90000 + 10000)::text,
        5,
        '0'
      );
      v_candidate := 'JX-PRJ-' || to_char(now(), 'YYYY') || '-' || v_digits;
      EXIT WHEN NOT EXISTS (
        SELECT 1 FROM public.client_projects WHERE project_reference = v_candidate
      );
      IF v_attempt > 20 THEN
        v_candidate := 'JX-PRJ-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.client_project_ref_seq')::text, 5, '0');
        EXIT;
      END IF;
    END LOOP;
    NEW.project_reference := v_candidate;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER trg_assign_client_project_ref
  BEFORE INSERT ON public.client_projects
  FOR EACH ROW EXECUTE FUNCTION public.assign_client_project_reference();

CREATE OR REPLACE TRIGGER set_client_projects_updated_at
  BEFORE UPDATE ON public.client_projects
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 5. Project Milestones (weighted progress calculation from real records)
CREATE TABLE IF NOT EXISTS public.project_milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.client_projects(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) >= 2 AND char_length(title) <= 180),
  description text,
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'in_progress', 'completed', 'delayed', 'on_hold')
  ),
  progress_weight integer NOT NULL DEFAULT 10 CHECK (progress_weight >= 0 AND progress_weight <= 100),
  start_date date,
  target_date date,
  completed_at timestamptz,
  display_order integer NOT NULL DEFAULT 0,
  is_customer_visible boolean NOT NULL DEFAULT true,
  customer_update text,
  internal_notes text,
  attachment_path text,
  attachment_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_milestones_project_order ON public.project_milestones(project_id, display_order ASC, created_at ASC);

CREATE OR REPLACE TRIGGER set_project_milestones_updated_at
  BEFORE UPDATE ON public.project_milestones
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 6. Customer Messages (two-way communication history with strict internal/customer separation)
CREATE TABLE IF NOT EXISTS public.customer_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid REFERENCES public.customers(id) ON DELETE CASCADE,
  quote_request_id uuid REFERENCES public.quote_requests(id) ON DELETE CASCADE,
  project_id uuid REFERENCES public.client_projects(id) ON DELETE SET NULL,
  sender_type text NOT NULL CHECK (sender_type IN ('customer', 'admin', 'system')),
  sender_name text NOT NULL,
  sender_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  body text NOT NULL CHECK (char_length(trim(body)) >= 1 AND char_length(body) <= 4000),
  is_internal boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_customer_messages_quote ON public.customer_messages(quote_request_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_customer_messages_project ON public.customer_messages(project_id, created_at ASC);

-- 7. Customer Access Tokens (single-use, time-limited, hash-only access links + revocation)
CREATE TABLE IF NOT EXISTS public.customer_access_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid REFERENCES public.customers(id) ON DELETE CASCADE,
  quote_request_id uuid NOT NULL REFERENCES public.quote_requests(id) ON DELETE CASCADE,
  reference_number text NOT NULL,
  email text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  session_token_hash text,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  revoked_at timestamptz,
  session_expires_at timestamptz,
  requester_ip text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cat_ref_email ON public.customer_access_tokens(upper(reference_number), lower(email), created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cat_session_hash ON public.customer_access_tokens(session_token_hash) WHERE session_token_hash IS NOT NULL;

-- 8. Review Invitation Tokens (single-use, tied to completed project & verified customer)
CREATE TABLE IF NOT EXISTS public.review_invitation_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.client_projects(id) ON DELETE CASCADE,
  quote_request_id uuid REFERENCES public.quote_requests(id) ON DELETE SET NULL,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  recipient_email text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  revoked_at timestamptz,
  sent_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rit_project ON public.review_invitation_tokens(project_id, created_at DESC);

-- 9. Moderated Customer Reviews (1 review per completed project; requires explicit consent + admin approval before publication)
CREATE TABLE IF NOT EXISTS public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL UNIQUE REFERENCES public.client_projects(id) ON DELETE CASCADE,
  quote_request_id uuid REFERENCES public.quote_requests(id) ON DELETE SET NULL,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  service_name text NOT NULL,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  testimonial text NOT NULL CHECK (char_length(trim(testimonial)) >= 10 AND char_length(testimonial) <= 2500),
  additional_feedback text,
  display_name text NOT NULL CHECK (char_length(trim(display_name)) >= 2 AND char_length(display_name) <= 120),
  company_name text,
  avatar_url text,
  publication_consent boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'pending_review' CHECK (
    status IN ('pending_review', 'approved', 'rejected', 'private_feedback', 'clarification_requested')
  ),
  is_featured boolean NOT NULL DEFAULT false,
  published_testimonial_id uuid REFERENCES public.testimonials(id) ON DELETE SET NULL,
  moderation_notes text,
  moderated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  moderated_at timestamptz,
  moderation_history jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reviews_status ON public.reviews(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reviews_customer ON public.reviews(customer_id);

CREATE OR REPLACE TRIGGER set_reviews_updated_at
  BEFORE UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Extend public.testimonials to link approved moderated reviews & display related service
ALTER TABLE public.testimonials
  ADD COLUMN IF NOT EXISTS service_name text,
  ADD COLUMN IF NOT EXISTS review_id uuid REFERENCES public.reviews(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false;

-- 10. Email Templates Catalog (admin-configurable toggle & subject metadata)
CREATE TABLE IF NOT EXISTS public.email_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_key text NOT NULL UNIQUE,
  category text NOT NULL CHECK (category IN ('quotation', 'project', 'review', 'security')),
  name text NOT NULL,
  subject_template text NOT NULL,
  description text,
  is_essential boolean NOT NULL DEFAULT true,
  is_enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE TRIGGER set_email_templates_updated_at
  BEFORE UPDATE ON public.email_templates
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 11. Email Notifications Outbox & Resend Delivery Tracking
CREATE TABLE IF NOT EXISTS public.email_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key text UNIQUE,
  customer_id uuid REFERENCES public.customers(id) ON DELETE SET NULL,
  quote_request_id uuid REFERENCES public.quote_requests(id) ON DELETE SET NULL,
  project_id uuid REFERENCES public.client_projects(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  template_key text NOT NULL,
  recipient_email text NOT NULL,
  subject text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'processing', 'sent', 'delivered', 'failed', 'bounced', 'skipped')
  ),
  resend_email_id text,
  attempt_count integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 3,
  last_error text,
  next_retry_at timestamptz,
  sent_at timestamptz,
  delivered_at timestamptz,
  bounced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_email_notifications_status ON public.email_notifications(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_notifications_resend_id ON public.email_notifications(resend_email_id) WHERE resend_email_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_email_notifications_quote ON public.email_notifications(quote_request_id);
CREATE INDEX IF NOT EXISTS idx_email_notifications_project ON public.email_notifications(project_id);

CREATE OR REPLACE TRIGGER set_email_notifications_updated_at
  BEFORE UPDATE ON public.email_notifications
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Seed all 19 JUPLEX Email Templates cleanly (idempotent)
INSERT INTO public.email_templates (template_key, category, name, subject_template, description, is_essential)
VALUES
  ('quote_received', 'quotation', 'Quotation Request Received', 'Quotation Request Received ({{reference}}) — JUPLEX Engineering Technologies', 'Sent immediately after customer submits a quotation brief.', true),
  ('quote_under_review', 'quotation', 'Request Under Review', 'Your Quotation Request ({{reference}}) Is Under Review', 'Sent when a JUPLEX specialist starts reviewing the quotation.', false),
  ('quote_info_required', 'quotation', 'Additional Information Required', 'Action Needed: Clarification Required for {{reference}}', 'Sent when additional specifications or files are requested.', true),
  ('quote_ready', 'quotation', 'Official Quotation Ready', 'Official Quotation Ready ({{reference}}) — JUPLEX Engineering Technologies', 'Sent when an official NGN quotation is approved and published.', true),
  ('quote_accepted', 'quotation', 'Quotation Accepted Confirmation', 'Quotation Accepted ({{reference}}) — Next Steps with JUPLEX', 'Sent after customer accepts an official quotation.', true),
  ('quote_declined', 'quotation', 'Quotation Declined Acknowledgement', 'Quotation Declined ({{reference}}) — JUPLEX Engineering Technologies', 'Sent after customer declines a quotation.', true),
  ('quote_expired', 'quotation', 'Quotation Expired Notice', 'Quotation Validity Expired ({{reference}})', 'Sent when a quotation validity period lapses.', false),
  ('project_confirmed', 'project', 'Project Confirmed', 'Project Confirmed ({{project_reference}}) — JUPLEX Engineering Technologies', 'Sent when an accepted quote is activated as a tracked project.', true),
  ('project_started', 'project', 'Project Execution Started', 'Work Has Started on Your Project ({{project_reference}})', 'Sent when project work moves to in progress.', false),
  ('milestone_completed', 'project', 'Milestone Completed', 'Milestone Completed on {{project_reference}}: {{milestone_title}}', 'Sent when a customer-visible project milestone is marked complete.', false),
  ('project_progress_updated', 'project', 'Project Progress Updated', 'Project Update for {{project_reference}} — JUPLEX Engineering Technologies', 'Sent when an administrator shares a customer-visible progress update.', false),
  ('project_delayed', 'project', 'Project Schedule Notice', 'Schedule Update for Project {{project_reference}}', 'Sent when a project or milestone experiences a schedule adjustment.', true),
  ('customer_action_required', 'project', 'Customer Action Required', 'Action Required on Project {{project_reference}}', 'Sent when client approval, feedback, or assets are required.', true),
  ('project_completed', 'project', 'Project Completed', 'Project Completed ({{project_reference}}) — Thank You from JUPLEX', 'Sent when a project is formally marked completed.', true),
  ('review_invitation', 'review', 'Customer Review Invitation', 'How Did We Do? Share Your Feedback on {{project_reference}}', 'Sent with a secure single-use review link upon project completion.', false),
  ('review_received', 'review', 'Review Submission Acknowledgement', 'Thank You for Reviewing JUPLEX Engineering Technologies', 'Sent when a customer submits a rating and testimonial.', true),
  ('review_published', 'review', 'Testimonial Published Confirmation', 'Your Testimonial Is Now Live — JUPLEX Engineering Technologies', 'Sent after admin approves and publishes a consented testimonial.', false),
  ('review_clarification', 'review', 'Review Clarification Request', 'Quick Question Regarding Your JUPLEX Review', 'Sent if an admin requests clarification before publishing.', true),
  ('customer_access_link', 'security', 'Secure Quotation Access Link', 'Your Secure Access Link ({{reference}}) — JUPLEX Tracking Portal', 'Single-use, time-limited verification link to open the tracking portal.', true)
ON CONFLICT (template_key) DO NOTHING;

-- 12. Strict Row Level Security (ZERO anonymous reads on any private lifecycle table!)
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_access_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.review_invitation_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_notifications ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.customers, public.notification_preferences, public.client_projects,
  public.project_milestones, public.customer_messages, public.customer_access_tokens,
  public.review_invitation_tokens, public.reviews, public.email_templates,
  public.email_notifications FROM anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.customers, public.notification_preferences,
  public.client_projects, public.project_milestones, public.customer_messages,
  public.review_invitation_tokens, public.reviews, public.email_templates,
  public.email_notifications TO authenticated;
GRANT SELECT ON public.customer_access_tokens TO authenticated;

-- RLS Policies for staff & admins
CREATE POLICY "Staff can manage customers" ON public.customers FOR ALL TO authenticated
  USING ((SELECT private.is_staff())) WITH CHECK ((SELECT private.is_staff()));

CREATE POLICY "Staff can manage notification preferences" ON public.notification_preferences FOR ALL TO authenticated
  USING ((SELECT private.is_staff())) WITH CHECK ((SELECT private.is_staff()));

CREATE POLICY "Staff can manage client projects" ON public.client_projects FOR ALL TO authenticated
  USING ((SELECT private.is_staff())) WITH CHECK ((SELECT private.is_staff()));

CREATE POLICY "Staff can manage project milestones" ON public.project_milestones FOR ALL TO authenticated
  USING ((SELECT private.is_staff())) WITH CHECK ((SELECT private.is_staff()));

CREATE POLICY "Staff can manage customer messages" ON public.customer_messages FOR ALL TO authenticated
  USING ((SELECT private.is_staff())) WITH CHECK ((SELECT private.is_staff()));

CREATE POLICY "Admins can view customer access tokens" ON public.customer_access_tokens FOR SELECT TO authenticated
  USING ((SELECT private.is_admin()));

CREATE POLICY "Staff can manage review invitation tokens" ON public.review_invitation_tokens FOR ALL TO authenticated
  USING ((SELECT private.is_staff())) WITH CHECK ((SELECT private.is_staff()));

CREATE POLICY "Staff can manage customer reviews" ON public.reviews FOR ALL TO authenticated
  USING ((SELECT private.is_staff())) WITH CHECK ((SELECT private.is_staff()));

CREATE POLICY "Staff can read email templates" ON public.email_templates FOR SELECT TO authenticated
  USING ((SELECT private.is_staff()));

CREATE POLICY "Admins can manage email templates" ON public.email_templates FOR ALL TO authenticated
  USING ((SELECT private.is_admin())) WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "Staff can view email notifications" ON public.email_notifications FOR SELECT TO authenticated
  USING ((SELECT private.is_staff()));

CREATE POLICY "Staff can insert and update email notifications" ON public.email_notifications FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_staff()));

CREATE POLICY "Staff can update email notifications" ON public.email_notifications FOR UPDATE TO authenticated
  USING ((SELECT private.is_staff())) WITH CHECK ((SELECT private.is_staff()));

-- 13. Public Storage bucket for optional customer review avatars / company logos
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'review-avatars',
  'review-avatars',
  true,
  3145728,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read review avatars"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'review-avatars');

CREATE POLICY "Staff manage review avatars"
  ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'review-avatars' AND (SELECT private.is_staff()))
  WITH CHECK (bucket_id = 'review-avatars' AND (SELECT private.is_staff()));

-- 14. Realtime publication for live customer & admin updates
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['client_projects', 'project_milestones', 'customer_messages', 'reviews', 'email_notifications']
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
END $$;
