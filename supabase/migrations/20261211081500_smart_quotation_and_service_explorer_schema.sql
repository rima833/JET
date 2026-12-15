-- JUPLEX Engineering Technologies — Smart Quotation Tracking & Interactive Service Explorer
-- Migration 006: Schema extensions, new tables, triggers, RLS, private storage, verification RPCs

-- 1. Service categories table (admin-manageable)
CREATE TABLE IF NOT EXISTS public.service_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE CHECK (char_length(trim(name)) >= 2),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  short_description text NOT NULL DEFAULT '',
  image_url text,
  icon text NOT NULL DEFAULT 'Layers',
  display_order integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE TRIGGER set_service_categories_updated_at
  BEFORE UPDATE ON public.service_categories
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 2. Extend public.services with explorer & discovery metadata (non-destructive)
ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS category_id uuid REFERENCES public.service_categories(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS process_steps jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS gallery jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS faqs jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS keywords jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS synonyms jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE INDEX IF NOT EXISTS idx_services_category_id ON public.services(category_id);

-- 3. Quotation form templates (service-specific wizard templates)
CREATE TABLE IF NOT EXISTS public.quotation_form_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) >= 2),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  service_id uuid REFERENCES public.services(id) ON DELETE SET NULL,
  category_label text NOT NULL DEFAULT 'General',
  description text NOT NULL DEFAULT '',
  icon text NOT NULL DEFAULT 'FileText',
  is_active boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_qft_service_id ON public.quotation_form_templates(service_id);
CREATE INDEX IF NOT EXISTS idx_qft_active_order ON public.quotation_form_templates(is_active, display_order);

CREATE OR REPLACE TRIGGER set_quotation_form_templates_updated_at
  BEFORE UPDATE ON public.quotation_form_templates
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 4. Quotation form questions
CREATE TABLE IF NOT EXISTS public.quotation_form_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id uuid NOT NULL REFERENCES public.quotation_form_templates(id) ON DELETE CASCADE,
  field_key text NOT NULL CHECK (field_key ~ '^[a-z0-9_]+$'),
  label text NOT NULL CHECK (char_length(trim(label)) >= 2),
  field_type text NOT NULL CHECK (
    field_type IN ('text', 'textarea', 'select', 'radio', 'checkbox', 'number', 'date', 'file')
  ),
  placeholder text,
  help_text text,
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_required boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (template_id, field_key)
);

CREATE INDEX IF NOT EXISTS idx_qfq_template_order
  ON public.quotation_form_questions(template_id, display_order);

CREATE OR REPLACE TRIGGER set_quotation_form_questions_updated_at
  BEFORE UPDATE ON public.quotation_form_questions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 5. Quotation pricing rules (optional configurable NGN estimate calculator)
CREATE TABLE IF NOT EXISTS public.quotation_pricing_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id uuid NOT NULL UNIQUE REFERENCES public.quotation_form_templates(id) ON DELETE CASCADE,
  service_id uuid REFERENCES public.services(id) ON DELETE SET NULL,
  is_enabled boolean NOT NULL DEFAULT false,
  currency text NOT NULL DEFAULT 'NGN',
  base_price numeric(14, 2) NOT NULL DEFAULT 0 CHECK (base_price >= 0),
  minimum_charge numeric(14, 2) NOT NULL DEFAULT 0 CHECK (minimum_charge >= 0),
  quantity_field_key text,
  unit_price numeric(14, 2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  option_modifiers jsonb NOT NULL DEFAULT '{}'::jsonb,
  quantity_discounts jsonb NOT NULL DEFAULT '[]'::jsonb,
  formula_notes text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_qpr_service_id ON public.quotation_pricing_rules(service_id);

CREATE OR REPLACE TRIGGER set_quotation_pricing_rules_updated_at
  BEFORE UPDATE ON public.quotation_pricing_rules
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 6. Extend public.quote_requests non-destructively for full 9-stage tracking & decisions
ALTER TABLE public.quote_requests
  ADD COLUMN IF NOT EXISTS template_id uuid REFERENCES public.quotation_form_templates(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS tracking_status text NOT NULL DEFAULT 'submitted' CHECK (
    tracking_status IN (
      'submitted',
      'under_review',
      'awaiting_information',
      'preparing_quotation',
      'quotation_sent',
      'accepted',
      'rejected',
      'expired',
      'completed'
    )
  ),
  ADD COLUMN IF NOT EXISTS estimated_price_min numeric(14, 2) CHECK (estimated_price_min IS NULL OR estimated_price_min >= 0),
  ADD COLUMN IF NOT EXISTS estimated_price_max numeric(14, 2) CHECK (estimated_price_max IS NULL OR estimated_price_max >= 0),
  ADD COLUMN IF NOT EXISTS estimated_price_breakdown jsonb,
  ADD COLUMN IF NOT EXISTS valid_until date,
  ADD COLUMN IF NOT EXISTS customer_visible_update text,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS approved_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS customer_decision text CHECK (customer_decision IS NULL OR customer_decision IN ('accepted', 'declined')),
  ADD COLUMN IF NOT EXISTS customer_decision_at timestamptz,
  ADD COLUMN IF NOT EXISTS customer_decision_note text;

CREATE INDEX IF NOT EXISTS idx_quotes_tracking_status ON public.quote_requests(tracking_status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_quotes_template_id ON public.quote_requests(template_id);
CREATE INDEX IF NOT EXISTS idx_quotes_email_ref ON public.quote_requests(lower(email), upper(reference_number));

-- Keep legacy status column aligned whenever tracking_status changes
CREATE OR REPLACE FUNCTION public.sync_quote_legacy_status()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.tracking_status IS DISTINCT FROM OLD.tracking_status OR TG_OP = 'INSERT' THEN
    NEW.status := CASE NEW.tracking_status
      WHEN 'submitted' THEN 'pending'
      WHEN 'under_review' THEN 'reviewed'
      WHEN 'awaiting_information' THEN 'reviewed'
      WHEN 'preparing_quotation' THEN 'reviewed'
      WHEN 'quotation_sent' THEN 'quoted'
      WHEN 'expired' THEN 'quoted'
      WHEN 'accepted' THEN 'accepted'
      WHEN 'completed' THEN 'accepted'
      WHEN 'rejected' THEN 'rejected'
      ELSE COALESCE(NEW.status, 'pending')
    END;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER sync_quote_legacy_status_trigger
  BEFORE INSERT OR UPDATE ON public.quote_requests
  FOR EACH ROW EXECUTE FUNCTION public.sync_quote_legacy_status();

-- Upgrade reference generator to non-guessable JX-QT-YYYY-XXXXX format with collision check
CREATE OR REPLACE FUNCTION public.assign_quote_reference()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_candidate text;
  v_digits text;
  v_attempt integer := 0;
BEGIN
  IF NEW.reference_number IS NULL OR trim(NEW.reference_number) = '' THEN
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
      v_candidate := 'JX-QT-' || to_char(now(), 'YYYY') || '-' || v_digits;
      EXIT WHEN NOT EXISTS (
        SELECT 1 FROM public.quote_requests WHERE reference_number = v_candidate
      );
      IF v_attempt > 25 THEN
        v_candidate := 'JX-QT-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.quote_ref_seq')::text, 5, '0') || upper(substr(encode(extensions.gen_random_bytes(2), 'hex'), 1, 2));
        EXIT;
      END IF;
    END LOOP;
    NEW.reference_number := v_candidate;
  END IF;
  RETURN NEW;
END;
$$;

-- 7. Quote request answers
CREATE TABLE IF NOT EXISTS public.quote_request_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_request_id uuid NOT NULL REFERENCES public.quote_requests(id) ON DELETE CASCADE,
  question_id uuid REFERENCES public.quotation_form_questions(id) ON DELETE SET NULL,
  field_key text NOT NULL,
  question_label text NOT NULL,
  answer_value jsonb NOT NULL DEFAULT '""'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_qra_quote_id ON public.quote_request_answers(quote_request_id);

-- 8. Quote status history & customer-visible timeline
CREATE TABLE IF NOT EXISTS public.quote_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_request_id uuid NOT NULL REFERENCES public.quote_requests(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (
    status IN (
      'submitted',
      'under_review',
      'awaiting_information',
      'preparing_quotation',
      'quotation_sent',
      'accepted',
      'rejected',
      'expired',
      'completed'
    )
  ),
  public_message text,
  internal_note text,
  actor_type text NOT NULL DEFAULT 'system' CHECK (actor_type IN ('system', 'admin', 'customer')),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_qsh_quote_created ON public.quote_status_history(quote_request_id, created_at ASC);

-- Backfill initial submitted history for any existing quote_requests without history
INSERT INTO public.quote_status_history (quote_request_id, status, public_message, actor_type, created_at)
SELECT qr.id, qr.tracking_status, 'Quotation request submitted and logged in JUPLEX review queue.', 'system', qr.created_at
FROM public.quote_requests qr
WHERE NOT EXISTS (
  SELECT 1 FROM public.quote_status_history h WHERE h.quote_request_id = qr.id
);

-- 9. Quotation documents (official PDFs and customer attachments)
CREATE TABLE IF NOT EXISTS public.quotation_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_request_id uuid NOT NULL REFERENCES public.quote_requests(id) ON DELETE CASCADE,
  document_type text NOT NULL DEFAULT 'official_quotation' CHECK (
    document_type IN ('official_quotation', 'customer_attachment', 'supporting_document')
  ),
  file_name text NOT NULL,
  storage_bucket text NOT NULL DEFAULT 'quotation-documents',
  storage_path text NOT NULL,
  mime_type text,
  file_size_bytes bigint,
  is_customer_visible boolean NOT NULL DEFAULT true,
  uploaded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_qdocs_quote_id ON public.quotation_documents(quote_request_id, created_at DESC);

-- 10. Customer verifications (strictly private — NO direct anon access!)
CREATE TABLE IF NOT EXISTS public.customer_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_request_id uuid NOT NULL REFERENCES public.quote_requests(id) ON DELETE CASCADE,
  reference_number text NOT NULL,
  email text NOT NULL,
  code_hash text NOT NULL,
  session_token_hash text,
  attempts integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 5,
  expires_at timestamptz NOT NULL,
  verified_at timestamptz,
  session_expires_at timestamptz,
  used_at timestamptz,
  requester_ip text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cv_ref_email_created ON public.customer_verifications(upper(reference_number), lower(email), created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cv_session_hash ON public.customer_verifications(session_token_hash) WHERE session_token_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_cv_quote_id ON public.customer_verifications(quote_request_id);

-- 11. Enable RLS & least-privilege grants
ALTER TABLE public.service_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotation_form_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotation_form_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotation_pricing_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quote_request_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quote_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotation_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_verifications ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.quote_request_answers, public.quote_status_history, public.quotation_documents, public.customer_verifications FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.service_categories, public.quotation_form_templates, public.quotation_form_questions, public.quotation_pricing_rules FROM anon;

GRANT SELECT ON public.service_categories, public.quotation_form_templates, public.quotation_form_questions, public.quotation_pricing_rules TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.service_categories, public.quotation_form_templates, public.quotation_form_questions, public.quotation_pricing_rules TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quote_request_answers, public.quote_status_history, public.quotation_documents TO authenticated;
GRANT SELECT ON public.customer_verifications TO authenticated;

-- RLS policies: service_categories
CREATE POLICY "Public can read published service categories"
  ON public.service_categories FOR SELECT TO anon USING (is_published = true);
CREATE POLICY "Authenticated read published or staff read all categories"
  ON public.service_categories FOR SELECT TO authenticated
  USING (is_published = true OR (SELECT private.is_staff()));
CREATE POLICY "Staff can manage service categories"
  ON public.service_categories FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_staff()));
CREATE POLICY "Staff can update service categories"
  ON public.service_categories FOR UPDATE TO authenticated
  USING ((SELECT private.is_staff())) WITH CHECK ((SELECT private.is_staff()));
CREATE POLICY "Admins can delete service categories"
  ON public.service_categories FOR DELETE TO authenticated
  USING ((SELECT private.is_admin()));

-- RLS policies: quotation_form_templates
CREATE POLICY "Public can read active quotation templates"
  ON public.quotation_form_templates FOR SELECT TO anon USING (is_active = true);
CREATE POLICY "Authenticated read active or staff read all templates"
  ON public.quotation_form_templates FOR SELECT TO authenticated
  USING (is_active = true OR (SELECT private.is_staff()));
CREATE POLICY "Admins can manage quotation templates"
  ON public.quotation_form_templates FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_admin()));
CREATE POLICY "Admins can update quotation templates"
  ON public.quotation_form_templates FOR UPDATE TO authenticated
  USING ((SELECT private.is_admin())) WITH CHECK ((SELECT private.is_admin()));
CREATE POLICY "Admins can delete quotation templates"
  ON public.quotation_form_templates FOR DELETE TO authenticated
  USING ((SELECT private.is_admin()));

-- RLS policies: quotation_form_questions
CREATE POLICY "Public can read questions for active templates"
  ON public.quotation_form_questions FOR SELECT TO anon
  USING (EXISTS (SELECT 1 FROM public.quotation_form_templates t WHERE t.id = template_id AND t.is_active = true));
CREATE POLICY "Authenticated read active questions or staff read all"
  ON public.quotation_form_questions FOR SELECT TO authenticated
  USING ((SELECT private.is_staff()) OR EXISTS (SELECT 1 FROM public.quotation_form_templates t WHERE t.id = template_id AND t.is_active = true));
CREATE POLICY "Admins can insert quotation questions"
  ON public.quotation_form_questions FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_admin()));
CREATE POLICY "Admins can update quotation questions"
  ON public.quotation_form_questions FOR UPDATE TO authenticated
  USING ((SELECT private.is_admin())) WITH CHECK ((SELECT private.is_admin()));
CREATE POLICY "Admins can delete quotation questions"
  ON public.quotation_form_questions FOR DELETE TO authenticated
  USING ((SELECT private.is_admin()));

-- RLS policies: quotation_pricing_rules
CREATE POLICY "Public can read enabled pricing rules"
  ON public.quotation_pricing_rules FOR SELECT TO anon USING (is_enabled = true);
CREATE POLICY "Authenticated read enabled or staff read all pricing rules"
  ON public.quotation_pricing_rules FOR SELECT TO authenticated
  USING (is_enabled = true OR (SELECT private.is_staff()));
CREATE POLICY "Admins can insert pricing rules"
  ON public.quotation_pricing_rules FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_admin()));
CREATE POLICY "Admins can update pricing rules"
  ON public.quotation_pricing_rules FOR UPDATE TO authenticated
  USING ((SELECT private.is_admin())) WITH CHECK ((SELECT private.is_admin()));
CREATE POLICY "Admins can delete pricing rules"
  ON public.quotation_pricing_rules FOR DELETE TO authenticated
  USING ((SELECT private.is_admin()));

-- RLS policies: private quote answers, history, documents, verifications (STAFF ONLY)
CREATE POLICY "Staff can view quote answers"
  ON public.quote_request_answers FOR SELECT TO authenticated USING ((SELECT private.is_staff()));
CREATE POLICY "Staff can view quote status history"
  ON public.quote_status_history FOR SELECT TO authenticated USING ((SELECT private.is_staff()));
CREATE POLICY "Staff can insert quote status history"
  ON public.quote_status_history FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_staff()));
CREATE POLICY "Staff can view quotation documents"
  ON public.quotation_documents FOR SELECT TO authenticated USING ((SELECT private.is_staff()));
CREATE POLICY "Staff can insert quotation documents"
  ON public.quotation_documents FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_staff()));
CREATE POLICY "Admins can delete quotation documents"
  ON public.quotation_documents FOR DELETE TO authenticated USING ((SELECT private.is_admin()));
CREATE POLICY "Admins can view verification audit records"
  ON public.customer_verifications FOR SELECT TO authenticated USING ((SELECT private.is_admin()));

-- 12. Private Storage bucket for official quotation documents
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'quotation-documents',
  'quotation-documents',
  false,
  15728640,
  ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "Staff read private quotation documents"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'quotation-documents' AND (SELECT private.is_staff()));

CREATE POLICY "Staff upload private quotation documents"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'quotation-documents' AND (SELECT private.is_staff()));

CREATE POLICY "Admins delete private quotation documents"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'quotation-documents' AND (SELECT private.is_admin()));

-- 13. Secure submission RPC for Smart Quotation Wizard (inserts quote + dynamic answers + initial history + attachment doc)
CREATE OR REPLACE FUNCTION public.submit_smart_quote_request(
  p_full_name text,
  p_company_name text,
  p_email text,
  p_phone text,
  p_service_id uuid,
  p_template_id uuid,
  p_service_name text,
  p_project_description text,
  p_estimated_budget text,
  p_preferred_contact_method text,
  p_preferred_completion_date date,
  p_attachment_path text,
  p_attachment_name text,
  p_answers jsonb DEFAULT '[]'::jsonb,
  p_estimated_price_min numeric DEFAULT NULL,
  p_estimated_price_max numeric DEFAULT NULL,
  p_estimated_price_breakdown jsonb DEFAULT NULL
)
RETURNS TABLE (reference_number text, created_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_quote_id uuid;
  v_ref text;
  v_created timestamptz;
  v_resolved_service_name text;
  v_item jsonb;
BEGIN
  IF p_service_id IS NOT NULL THEN
    SELECT s.title INTO v_resolved_service_name
    FROM public.services s
    WHERE s.id = p_service_id AND s.is_published = true;
  END IF;

  INSERT INTO public.quote_requests (
    reference_number,
    full_name,
    company_name,
    email,
    phone,
    service_id,
    template_id,
    service_name,
    project_description,
    estimated_budget,
    preferred_contact_method,
    preferred_completion_date,
    attachment_path,
    attachment_name,
    status,
    tracking_status,
    estimated_price_min,
    estimated_price_max,
    estimated_price_breakdown,
    customer_visible_update,
    quoted_amount,
    internal_notes
  )
  VALUES (
    '',
    trim(p_full_name),
    NULLIF(trim(COALESCE(p_company_name, '')), ''),
    lower(trim(p_email)),
    trim(p_phone),
    CASE WHEN v_resolved_service_name IS NOT NULL THEN p_service_id ELSE NULL END,
    p_template_id,
    COALESCE(v_resolved_service_name, NULLIF(trim(COALESCE(p_service_name, '')), ''), 'Custom Service Request'),
    trim(p_project_description),
    NULLIF(trim(COALESCE(p_estimated_budget, '')), ''),
    COALESCE(NULLIF(trim(COALESCE(p_preferred_contact_method, '')), ''), 'phone'),
    p_preferred_completion_date,
    NULLIF(trim(COALESCE(p_attachment_path, '')), ''),
    NULLIF(trim(COALESCE(p_attachment_name, '')), ''),
    'pending',
    'submitted',
    p_estimated_price_min,
    p_estimated_price_max,
    p_estimated_price_breakdown,
    'Your quotation request has been received and queued for review by our team in Abuja.',
    NULL,
    NULL
  )
  RETURNING id, quote_requests.reference_number, quote_requests.created_at
  INTO v_quote_id, v_ref, v_created;

  -- Insert dynamic wizard answers
  IF jsonb_typeof(p_answers) = 'array' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_answers)
    LOOP
      INSERT INTO public.quote_request_answers (
        quote_request_id,
        question_id,
        field_key,
        question_label,
        answer_value
      )
      VALUES (
        v_quote_id,
        NULLIF(v_item ->> 'question_id', '')::uuid,
        COALESCE(v_item ->> 'field_key', 'custom'),
        COALESCE(v_item ->> 'question_label', 'Requirement'),
        COALESCE(v_item -> 'answer_value', '""'::jsonb)
      );
    END LOOP;
  END IF;

  -- Initial timeline entry
  INSERT INTO public.quote_status_history (
    quote_request_id,
    status,
    public_message,
    actor_type
  )
  VALUES (
    v_quote_id,
    'submitted',
    'Quotation request submitted successfully. Awaiting initial review by JUPLEX Engineering Technologies.',
    'system'
  );

  -- Record attachment metadata if provided
  IF NULLIF(trim(COALESCE(p_attachment_path, '')), '') IS NOT NULL THEN
    INSERT INTO public.quotation_documents (
      quote_request_id,
      document_type,
      file_name,
      storage_bucket,
      storage_path,
      is_customer_visible
    )
    VALUES (
      v_quote_id,
      'customer_attachment',
      COALESCE(NULLIF(trim(COALESCE(p_attachment_name, '')), ''), 'attachment'),
      'quote-attachments',
      trim(p_attachment_path),
      true
    );
  END IF;

  RETURN QUERY SELECT v_ref, v_created;
END;
$$;

-- 14. Secure Customer Verification & Tracking RPCs (zero enumeration, brute-force protected, single-use OTP)
CREATE OR REPLACE FUNCTION public.create_quote_verification(
  p_reference_number text,
  p_email text,
  p_code_hash text,
  p_ip text DEFAULT NULL
)
RETURNS TABLE (issued boolean, rate_limited boolean, customer_name text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_quote_id uuid;
  v_full_name text;
  v_recent_count integer;
BEGIN
  -- Rate limit: max 5 verification requests per 15 minutes for the same ref/email
  SELECT count(*) INTO v_recent_count
  FROM public.customer_verifications
  WHERE (upper(reference_number) = upper(trim(p_reference_number)) OR lower(email) = lower(trim(p_email)))
    AND created_at > now() - interval '15 minutes';

  IF v_recent_count >= 5 THEN
    RETURN QUERY SELECT false, true, NULL::text;
    RETURN;
  END IF;

  SELECT id, full_name INTO v_quote_id, v_full_name
  FROM public.quote_requests
  WHERE upper(reference_number) = upper(trim(p_reference_number))
    AND lower(email) = lower(trim(p_email))
  LIMIT 1;

  IF v_quote_id IS NULL THEN
    -- Return non-leaking false (API route returns identical message)
    RETURN QUERY SELECT false, false, NULL::text;
    RETURN;
  END IF;

  -- Expire prior unverified codes for this quote
  UPDATE public.customer_verifications
  SET used_at = now()
  WHERE quote_request_id = v_quote_id AND used_at IS NULL AND verified_at IS NULL;

  INSERT INTO public.customer_verifications (
    quote_request_id,
    reference_number,
    email,
    code_hash,
    expires_at,
    requester_ip
  )
  VALUES (
    v_quote_id,
    upper(trim(p_reference_number)),
    lower(trim(p_email)),
    p_code_hash,
    now() + interval '10 minutes',
    p_ip
  );

  RETURN QUERY SELECT true, false, v_full_name;
END;
$$;

CREATE OR REPLACE FUNCTION public.verify_quote_code(
  p_reference_number text,
  p_email text,
  p_code_hash text,
  p_session_token_hash text
)
RETURNS TABLE (verified boolean, error_code text, quote_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_rec public.customer_verifications%ROWTYPE;
BEGIN
  SELECT * INTO v_rec
  FROM public.customer_verifications
  WHERE upper(reference_number) = upper(trim(p_reference_number))
    AND lower(email) = lower(trim(p_email))
    AND used_at IS NULL
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_rec.id IS NULL THEN
    RETURN QUERY SELECT false, 'invalid_or_expired', NULL::uuid;
    RETURN;
  END IF;

  IF v_rec.expires_at < now() THEN
    UPDATE public.customer_verifications SET used_at = now() WHERE id = v_rec.id;
    RETURN QUERY SELECT false, 'expired', NULL::uuid;
    RETURN;
  END IF;

  IF v_rec.attempts >= v_rec.max_attempts THEN
    UPDATE public.customer_verifications SET used_at = now() WHERE id = v_rec.id;
    RETURN QUERY SELECT false, 'too_many_attempts', NULL::uuid;
    RETURN;
  END IF;

  IF v_rec.code_hash <> p_code_hash THEN
    UPDATE public.customer_verifications
    SET attempts = attempts + 1
    WHERE id = v_rec.id;
    RETURN QUERY SELECT false, 'invalid_code', NULL::uuid;
    RETURN;
  END IF;

  -- Mark OTP used (single-use) and bind verified session token hash (valid 2 hours)
  UPDATE public.customer_verifications
  SET
    verified_at = now(),
    used_at = now(),
    session_token_hash = p_session_token_hash,
    session_expires_at = now() + interval '2 hours'
  WHERE id = v_rec.id;

  RETURN QUERY SELECT true, NULL::text, v_rec.quote_request_id;
END;
$$;

-- Fetch sanitized customer-facing quotation view ONLY for a valid verified session token
CREATE OR REPLACE FUNCTION public.get_verified_quotation_details(
  p_session_token_hash text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_quote_id uuid;
  v_quote record;
  v_history jsonb;
  v_docs jsonb;
  v_answers jsonb;
BEGIN
  SELECT cv.quote_request_id INTO v_quote_id
  FROM public.customer_verifications cv
  WHERE cv.session_token_hash = p_session_token_hash
    AND cv.verified_at IS NOT NULL
    AND cv.session_expires_at > now()
  ORDER BY cv.verified_at DESC
  LIMIT 1;

  IF v_quote_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT
    id,
    reference_number,
    full_name,
    company_name,
    email,
    phone,
    service_name,
    project_description,
    estimated_budget,
    preferred_contact_method,
    preferred_completion_date,
    tracking_status,
    estimated_price_min,
    estimated_price_max,
    estimated_price_breakdown,
    CASE WHEN tracking_status IN ('quotation_sent', 'accepted', 'rejected', 'expired', 'completed') THEN quoted_amount ELSE NULL END AS approved_amount,
    valid_until,
    customer_visible_update,
    approved_at,
    customer_decision,
    customer_decision_at,
    customer_decision_note,
    created_at,
    updated_at
  INTO v_quote
  FROM public.quote_requests
  WHERE id = v_quote_id;

  IF v_quote.id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', h.id,
    'status', h.status,
    'public_message', h.public_message,
    'actor_type', h.actor_type,
    'created_at', h.created_at
  ) ORDER BY h.created_at ASC), '[]'::jsonb)
  INTO v_history
  FROM public.quote_status_history h
  WHERE h.quote_request_id = v_quote_id;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', d.id,
    'document_type', d.document_type,
    'file_name', d.file_name,
    'storage_bucket', d.storage_bucket,
    'storage_path', d.storage_path,
    'mime_type', d.mime_type,
    'created_at', d.created_at
  ) ORDER BY d.created_at DESC), '[]'::jsonb)
  INTO v_docs
  FROM public.quotation_documents d
  WHERE d.quote_request_id = v_quote_id
    AND d.is_customer_visible = true;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'field_key', a.field_key,
    'question_label', a.question_label,
    'answer_value', a.answer_value
  ) ORDER BY a.created_at ASC), '[]'::jsonb)
  INTO v_answers
  FROM public.quote_request_answers a
  WHERE a.quote_request_id = v_quote_id;

  RETURN jsonb_build_object(
    'quote', to_jsonb(v_quote),
    'timeline', v_history,
    'documents', v_docs,
    'answers', v_answers
  );
END;
$$;

-- Verified customer accept/decline quotation decision RPC
CREATE OR REPLACE FUNCTION public.record_customer_quote_decision(
  p_session_token_hash text,
  p_decision text,
  p_note text DEFAULT NULL
)
RETURNS TABLE (ok boolean, error_code text, reference_number text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_quote public.quote_requests%ROWTYPE;
  v_new_status text;
BEGIN
  IF p_decision NOT IN ('accepted', 'declined') THEN
    RETURN QUERY SELECT false, 'invalid_decision', NULL::text;
    RETURN;
  END IF;

  SELECT qr.* INTO v_quote
  FROM public.customer_verifications cv
  JOIN public.quote_requests qr ON qr.id = cv.quote_request_id
  WHERE cv.session_token_hash = p_session_token_hash
    AND cv.verified_at IS NOT NULL
    AND cv.session_expires_at > now()
  ORDER BY cv.verified_at DESC
  LIMIT 1;

  IF v_quote.id IS NULL THEN
    RETURN QUERY SELECT false, 'unauthorized', NULL::text;
    RETURN;
  END IF;

  IF v_quote.tracking_status <> 'quotation_sent' THEN
    RETURN QUERY SELECT false, 'decision_not_available', v_quote.reference_number;
    RETURN;
  END IF;

  IF v_quote.valid_until IS NOT NULL AND v_quote.valid_until < current_date THEN
    UPDATE public.quote_requests SET tracking_status = 'expired' WHERE id = v_quote.id;
    RETURN QUERY SELECT false, 'quotation_expired', v_quote.reference_number;
    RETURN;
  END IF;

  v_new_status := CASE WHEN p_decision = 'accepted' THEN 'accepted' ELSE 'rejected' END;

  UPDATE public.quote_requests
  SET
    tracking_status = v_new_status,
    customer_decision = p_decision,
    customer_decision_at = now(),
    customer_decision_note = NULLIF(trim(COALESCE(p_note, '')), ''),
    customer_visible_update = CASE
      WHEN p_decision = 'accepted' THEN 'You accepted the official quotation. Our team will reach out shortly to begin execution.'
      ELSE 'You declined the official quotation. Contact us anytime if you would like to revise the scope.'
    END
  WHERE id = v_quote.id;

  INSERT INTO public.quote_status_history (
    quote_request_id,
    status,
    public_message,
    actor_type
  )
  VALUES (
    v_quote.id,
    v_new_status,
    CASE
      WHEN p_decision = 'accepted' THEN 'Customer accepted the official quotation.' || COALESCE(' Note: ' || NULLIF(trim(COALESCE(p_note, '')), ''), '')
      ELSE 'Customer declined the official quotation.' || COALESCE(' Note: ' || NULLIF(trim(COALESCE(p_note, '')), ''), '')
    END,
    'customer'
  );

  RETURN QUERY SELECT true, NULL::text, v_quote.reference_number;
END;
$$;

-- Verified customer follow-up question RPC
CREATE OR REPLACE FUNCTION public.post_customer_quote_question(
  p_session_token_hash text,
  p_message text
)
RETURNS TABLE (ok boolean, reference_number text, customer_name text, customer_email text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_quote public.quote_requests%ROWTYPE;
BEGIN
  IF char_length(trim(COALESCE(p_message, ''))) < 3 OR char_length(p_message) > 2000 THEN
    RETURN QUERY SELECT false, NULL::text, NULL::text, NULL::text;
    RETURN;
  END IF;

  SELECT qr.* INTO v_quote
  FROM public.customer_verifications cv
  JOIN public.quote_requests qr ON qr.id = cv.quote_request_id
  WHERE cv.session_token_hash = p_session_token_hash
    AND cv.verified_at IS NOT NULL
    AND cv.session_expires_at > now()
  ORDER BY cv.verified_at DESC
  LIMIT 1;

  IF v_quote.id IS NULL THEN
    RETURN QUERY SELECT false, NULL::text, NULL::text, NULL::text;
    RETURN;
  END IF;

  INSERT INTO public.quote_status_history (
    quote_request_id,
    status,
    public_message,
    actor_type
  )
  VALUES (
    v_quote.id,
    v_quote.tracking_status,
    'Customer message: ' || trim(p_message),
    'customer'
  );

  RETURN QUERY SELECT true, v_quote.reference_number, v_quote.full_name, v_quote.email;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_smart_quote_request(text, text, text, text, uuid, uuid, text, text, text, text, date, text, text, jsonb, numeric, numeric, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_smart_quote_request(text, text, text, text, uuid, uuid, text, text, text, text, date, text, text, jsonb, numeric, numeric, jsonb) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.create_quote_verification(text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_quote_verification(text, text, text, text) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.verify_quote_code(text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_quote_code(text, text, text, text) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.get_verified_quotation_details(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_verified_quotation_details(text) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.record_customer_quote_decision(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_customer_quote_decision(text, text, text) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.post_customer_quote_question(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.post_customer_quote_question(text, text) TO anon, authenticated;

-- 15. Enable Realtime on quote_status_history so live status timelines update
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'quote_status_history'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.quote_status_history;
  END IF;
END;
$$;
