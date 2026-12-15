-- JUPLEX Engineering Technologies — Trusted Server-Side Customer Lifecycle RPCs
-- Migration 009: Secure Token Exchange, Unified 6-Tab Portal Query, Weighted Progress,
-- Customer Messages, Preferences, Single-Use Review Submissions & Outbox Delivery Helpers.

-- 1. Create single-use, time-limited customer access link (30 min expiry, rate-limited, non-enumerating)
CREATE OR REPLACE FUNCTION public.create_customer_access_link(
  p_reference_number text,
  p_email text,
  p_token_hash text,
  p_ip text DEFAULT NULL
)
RETURNS TABLE (
  issued boolean,
  rate_limited boolean,
  customer_id uuid,
  quote_request_id uuid,
  customer_name text,
  service_name text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_quote record;
  v_recent_count integer;
BEGIN
  SELECT count(*) INTO v_recent_count
  FROM public.customer_access_tokens
  WHERE (upper(reference_number) = upper(trim(p_reference_number)) OR lower(email) = lower(trim(p_email)))
    AND created_at > now() - interval '15 minutes';

  IF v_recent_count >= 5 THEN
    RETURN QUERY SELECT false, true, NULL::uuid, NULL::uuid, NULL::text, NULL::text;
    RETURN;
  END IF;

  SELECT qr.id, qr.customer_id, qr.full_name, qr.service_name, qr.reference_number
  INTO v_quote
  FROM public.quote_requests qr
  WHERE upper(qr.reference_number) = upper(trim(p_reference_number))
    AND lower(qr.email) = lower(trim(p_email))
  LIMIT 1;

  IF v_quote.id IS NULL THEN
    -- Non-enumerating: do not reveal whether reference or email exists
    RETURN QUERY SELECT false, false, NULL::uuid, NULL::uuid, NULL::text, NULL::text;
    RETURN;
  END IF;

  -- Revoke previous unused access tokens for this quotation
  UPDATE public.customer_access_tokens
  SET revoked_at = now()
  WHERE quote_request_id = v_quote.id
    AND used_at IS NULL
    AND revoked_at IS NULL;

  INSERT INTO public.customer_access_tokens (
    customer_id,
    quote_request_id,
    reference_number,
    email,
    token_hash,
    expires_at,
    requester_ip
  )
  VALUES (
    v_quote.customer_id,
    v_quote.id,
    v_quote.reference_number,
    lower(trim(p_email)),
    p_token_hash,
    now() + interval '30 minutes',
    p_ip
  );

  RETURN QUERY SELECT true, false, v_quote.customer_id, v_quote.id, v_quote.full_name, COALESCE(v_quote.service_name, 'JUPLEX Service');
END;
$$;

-- 2. Consume single-use access link token & establish 4-hour verified customer session
CREATE OR REPLACE FUNCTION public.consume_customer_access_token(
  p_token_hash text,
  p_session_token_hash text
)
RETURNS TABLE (
  verified boolean,
  error_code text,
  quote_request_id uuid,
  reference_number text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tok public.customer_access_tokens%ROWTYPE;
BEGIN
  SELECT * INTO v_tok
  FROM public.customer_access_tokens
  WHERE token_hash = p_token_hash
  LIMIT 1;

  IF v_tok.id IS NULL THEN
    RETURN QUERY SELECT false, 'invalid_token', NULL::uuid, NULL::text;
    RETURN;
  END IF;

  IF v_tok.revoked_at IS NOT NULL THEN
    RETURN QUERY SELECT false, 'revoked', NULL::uuid, NULL::text;
    RETURN;
  END IF;

  IF v_tok.used_at IS NOT NULL THEN
    RETURN QUERY SELECT false, 'already_used', NULL::uuid, NULL::text;
    RETURN;
  END IF;

  IF v_tok.expires_at < now() THEN
    UPDATE public.customer_access_tokens SET revoked_at = now() WHERE id = v_tok.id;
    RETURN QUERY SELECT false, 'expired', NULL::uuid, NULL::text;
    RETURN;
  END IF;

  -- Consume token (single-use) and bind session token hash (valid 4 hours)
  UPDATE public.customer_access_tokens
  SET
    used_at = now(),
    session_token_hash = p_session_token_hash,
    session_expires_at = now() + interval '4 hours'
  WHERE id = v_tok.id;

  -- Also mirror verified session into customer_verifications so existing PDF & decision RPCs work seamlessly
  INSERT INTO public.customer_verifications (
    quote_request_id,
    reference_number,
    email,
    code_hash,
    session_token_hash,
    expires_at,
    verified_at,
    session_expires_at,
    used_at
  )
  VALUES (
    v_tok.quote_request_id,
    v_tok.reference_number,
    v_tok.email,
    'access_link_verified',
    p_session_token_hash,
    now() + interval '30 minutes',
    now(),
    now() + interval '4 hours',
    now()
  );

  RETURN QUERY SELECT true, NULL::text, v_tok.quote_request_id, v_tok.reference_number;
END;
$$;

-- 3. Unified sanitized Customer Tracking Portal payload (Overview, Quotation, Project Progress, Documents, Messages, Review, Preferences)
CREATE OR REPLACE FUNCTION public.get_verified_customer_portal(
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
  v_customer record;
  v_project record;
  v_history jsonb;
  v_docs jsonb;
  v_answers jsonb;
  v_milestones jsonb;
  v_messages jsonb;
  v_prefs jsonb;
  v_review jsonb;
  v_total_weight integer := 0;
  v_completed_weight integer := 0;
  v_progress_percent integer := 0;
  v_has_review_invite boolean := false;
BEGIN
  -- Accept verified session from either customer_verifications (OTP/link) or customer_access_tokens (magic link)
  SELECT cv.quote_request_id INTO v_quote_id
  FROM public.customer_verifications cv
  WHERE cv.session_token_hash = p_session_token_hash
    AND cv.verified_at IS NOT NULL
    AND cv.session_expires_at > now()
  ORDER BY cv.verified_at DESC
  LIMIT 1;

  IF v_quote_id IS NULL THEN
    SELECT cat.quote_request_id INTO v_quote_id
    FROM public.customer_access_tokens cat
    WHERE cat.session_token_hash = p_session_token_hash
      AND cat.used_at IS NOT NULL
      AND cat.revoked_at IS NULL
      AND cat.session_expires_at > now()
    ORDER BY cat.used_at DESC
    LIMIT 1;
  END IF;

  IF v_quote_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT
    id,
    customer_id,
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
    is_cancelled,
    estimated_price_min,
    estimated_price_max,
    estimated_price_breakdown,
    CASE
      WHEN tracking_status IN ('quotation_sent', 'accepted', 'rejected', 'expired', 'completed') THEN quoted_amount
      ELSE NULL
    END AS approved_amount,
    valid_until,
    terms_and_conditions,
    payment_instructions,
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

  -- Customer profile
  SELECT id, full_name, email, phone, company_name, created_at
  INTO v_customer
  FROM public.customers
  WHERE id = v_quote.customer_id;

  -- Quotation status timeline (strictly excludes internal_note)
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', h.id,
        'status', h.status,
        'public_message', h.public_message,
        'actor_type', h.actor_type,
        'created_at', h.created_at
      )
      ORDER BY h.created_at ASC
    ),
    '[]'::jsonb
  ) INTO v_history
  FROM public.quote_status_history h
  WHERE h.quote_request_id = v_quote_id;

  -- Customer-visible documents
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', d.id,
        'document_type', d.document_type,
        'file_name', d.file_name,
        'mime_type', d.mime_type,
        'file_size_bytes', d.file_size_bytes,
        'created_at', d.created_at
      )
      ORDER BY d.created_at DESC
    ),
    '[]'::jsonb
  ) INTO v_docs
  FROM public.quotation_documents d
  WHERE d.quote_request_id = v_quote_id
    AND d.is_customer_visible = true;

  -- Submitted answers
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'field_key', a.field_key,
        'question_label', a.question_label,
        'answer_value', a.answer_value
      )
      ORDER BY a.created_at ASC
    ),
    '[]'::jsonb
  ) INTO v_answers
  FROM public.quote_request_answers a
  WHERE a.quote_request_id = v_quote_id;

  -- Linked active/completed execution project (excludes internal_notes!)
  SELECT
    p.id,
    p.project_reference,
    p.title,
    p.service_name,
    p.status,
    p.start_date,
    p.target_completion_date,
    p.completed_at,
    p.customer_visible_summary,
    p.created_at,
    p.updated_at
  INTO v_project
  FROM public.client_projects p
  WHERE p.quote_request_id = v_quote_id
  LIMIT 1;

  IF v_project.id IS NOT NULL THEN
    -- Customer-visible milestones (excludes internal_notes!)
    SELECT
      COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'id', m.id,
            'title', m.title,
            'description', m.description,
            'status', m.status,
            'progress_weight', m.progress_weight,
            'start_date', m.start_date,
            'target_date', m.target_date,
            'completed_at', m.completed_at,
            'display_order', m.display_order,
            'customer_update', m.customer_update,
            'attachment_name', m.attachment_name
          )
          ORDER BY m.display_order ASC, m.created_at ASC
        ),
        '[]'::jsonb
      ),
      COALESCE(SUM(m.progress_weight), 0),
      COALESCE(SUM(CASE WHEN m.status = 'completed' THEN m.progress_weight ELSE 0 END), 0)
    INTO v_milestones, v_total_weight, v_completed_weight
    FROM public.project_milestones m
    WHERE m.project_id = v_project.id
      AND m.is_customer_visible = true;

    IF v_total_weight > 0 THEN
      v_progress_percent := LEAST(100, ROUND((v_completed_weight::numeric / v_total_weight::numeric) * 100)::integer);
    ELSIF v_project.status = 'completed' THEN
      v_progress_percent := 100;
    ELSE
      v_progress_percent := 0;
    END IF;

    -- Existing submitted review for this project (sanitized)
    SELECT jsonb_build_object(
      'id', r.id,
      'rating', r.rating,
      'testimonial', r.testimonial,
      'display_name', r.display_name,
      'company_name', r.company_name,
      'publication_consent', r.publication_consent,
      'status', r.status,
      'created_at', r.created_at
    )
    INTO v_review
    FROM public.reviews r
    WHERE r.project_id = v_project.id
    LIMIT 1;

    -- Check if an active unused review invitation exists
    SELECT EXISTS (
      SELECT 1 FROM public.review_invitation_tokens rit
      WHERE rit.project_id = v_project.id
        AND rit.used_at IS NULL
        AND rit.revoked_at IS NULL
        AND rit.expires_at > now()
    ) INTO v_has_review_invite;
  ELSE
    v_milestones := '[]'::jsonb;
    v_review := NULL;
  END IF;

  -- Two-way customer messages (strictly excludes is_internal = true!)
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', cm.id,
        'sender_type', cm.sender_type,
        'sender_name', cm.sender_name,
        'body', cm.body,
        'created_at', cm.created_at
      )
      ORDER BY cm.created_at ASC
    ),
    '[]'::jsonb
  ) INTO v_messages
  FROM public.customer_messages cm
  WHERE (cm.quote_request_id = v_quote_id OR (v_project.id IS NOT NULL AND cm.project_id = v_project.id))
    AND cm.is_internal = false;

  -- Customer notification preferences
  SELECT jsonb_build_object(
    'milestone_notifications', np.milestone_notifications,
    'project_updates', np.project_updates,
    'review_reminders', np.review_reminders,
    'marketing_emails', np.marketing_emails
  ) INTO v_prefs
  FROM public.notification_preferences np
  WHERE np.customer_id = v_quote.customer_id
  LIMIT 1;

  RETURN jsonb_build_object(
    'quote', to_jsonb(v_quote),
    'customer', CASE WHEN v_customer.id IS NOT NULL THEN to_jsonb(v_customer) ELSE NULL END,
    'timeline', v_history,
    'documents', v_docs,
    'answers', v_answers,
    'project', CASE
      WHEN v_project.id IS NOT NULL THEN
        to_jsonb(v_project) || jsonb_build_object(
          'progress_percent', v_progress_percent,
          'total_weight', v_total_weight,
          'completed_weight', v_completed_weight
        )
      ELSE NULL
    END,
    'milestones', v_milestones,
    'messages', v_messages,
    'preferences', COALESCE(v_prefs, jsonb_build_object(
      'milestone_notifications', true,
      'project_updates', true,
      'review_reminders', true,
      'marketing_emails', false
    )),
    'review', v_review,
    'review_eligible', (v_project.id IS NOT NULL AND v_project.status = 'completed' AND v_review IS NULL),
    'has_active_review_invite', v_has_review_invite
  );
END;
$$;

-- 4. Post a verified customer message (into customer_messages & timeline)
CREATE OR REPLACE FUNCTION public.post_verified_customer_message(
  p_session_token_hash text,
  p_body text
)
RETURNS TABLE (
  ok boolean,
  quote_request_id uuid,
  project_id uuid,
  customer_id uuid,
  reference_number text,
  customer_name text,
  customer_email text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_quote_id uuid;
  v_quote record;
  v_project_id uuid;
BEGIN
  IF char_length(trim(COALESCE(p_body, ''))) < 2 OR char_length(p_body) > 4000 THEN
    RETURN QUERY SELECT false, NULL::uuid, NULL::uuid, NULL::uuid, NULL::text, NULL::text, NULL::text;
    RETURN;
  END IF;

  SELECT cv.quote_request_id INTO v_quote_id
  FROM public.customer_verifications cv
  WHERE cv.session_token_hash = p_session_token_hash
    AND cv.verified_at IS NOT NULL
    AND cv.session_expires_at > now()
  ORDER BY cv.verified_at DESC
  LIMIT 1;

  IF v_quote_id IS NULL THEN
    RETURN QUERY SELECT false, NULL::uuid, NULL::uuid, NULL::uuid, NULL::text, NULL::text, NULL::text;
    RETURN;
  END IF;

  SELECT id, customer_id, reference_number, full_name, email, tracking_status
  INTO v_quote
  FROM public.quote_requests
  WHERE id = v_quote_id;

  SELECT id INTO v_project_id
  FROM public.client_projects
  WHERE quote_request_id = v_quote_id
  LIMIT 1;

  INSERT INTO public.customer_messages (
    customer_id,
    quote_request_id,
    project_id,
    sender_type,
    sender_name,
    body,
    is_internal
  )
  VALUES (
    v_quote.customer_id,
    v_quote.id,
    v_project_id,
    'customer',
    v_quote.full_name,
    trim(p_body),
    false
  );

  INSERT INTO public.quote_status_history (
    quote_request_id,
    status,
    public_message,
    actor_type
  )
  VALUES (
    v_quote.id,
    v_quote.tracking_status,
    'Customer message: ' || left(trim(p_body), 400),
    'customer'
  );

  RETURN QUERY SELECT true, v_quote.id, v_project_id, v_quote.customer_id, v_quote.reference_number, v_quote.full_name, v_quote.email;
END;
$$;

-- 5. Update verified customer's non-essential notification preferences
CREATE OR REPLACE FUNCTION public.update_verified_customer_preferences(
  p_session_token_hash text,
  p_milestone_notifications boolean,
  p_project_updates boolean,
  p_review_reminders boolean,
  p_marketing_emails boolean
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_customer_id uuid;
BEGIN
  SELECT qr.customer_id INTO v_customer_id
  FROM public.customer_verifications cv
  JOIN public.quote_requests qr ON qr.id = cv.quote_request_id
  WHERE cv.session_token_hash = p_session_token_hash
    AND cv.verified_at IS NOT NULL
    AND cv.session_expires_at > now()
  ORDER BY cv.verified_at DESC
  LIMIT 1;

  IF v_customer_id IS NULL THEN
    RETURN false;
  END IF;

  INSERT INTO public.notification_preferences (
    customer_id,
    milestone_notifications,
    project_updates,
    review_reminders,
    marketing_emails
  )
  VALUES (
    v_customer_id,
    COALESCE(p_milestone_notifications, true),
    COALESCE(p_project_updates, true),
    COALESCE(p_review_reminders, true),
    COALESCE(p_marketing_emails, false)
  )
  ON CONFLICT (customer_id) DO UPDATE SET
    milestone_notifications = EXCLUDED.milestone_notifications,
    project_updates = EXCLUDED.project_updates,
    review_reminders = EXCLUDED.review_reminders,
    marketing_emails = EXCLUDED.marketing_emails,
    updated_at = now();

  RETURN true;
END;
$$;

-- 6. One-click marketing unsubscribe by secure token
CREATE OR REPLACE FUNCTION public.unsubscribe_marketing_by_token(
  p_unsubscribe_token text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_updated integer;
BEGIN
  UPDATE public.notification_preferences
  SET marketing_emails = false, updated_at = now()
  WHERE unsubscribe_token = p_unsubscribe_token;

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated > 0;
END;
$$;

-- 7. Preview a review invitation by token hash (validates single-use, expiry, revocation, duplicate review)
CREATE OR REPLACE FUNCTION public.get_review_invitation_preview(
  p_token_hash text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_inv record;
  v_project record;
  v_customer record;
  v_existing_review uuid;
BEGIN
  SELECT * INTO v_inv
  FROM public.review_invitation_tokens
  WHERE token_hash = p_token_hash
  LIMIT 1;

  IF v_inv.id IS NULL THEN
    RETURN jsonb_build_object('valid', false, 'error_code', 'invalid_token');
  END IF;

  IF v_inv.revoked_at IS NOT NULL THEN
    RETURN jsonb_build_object('valid', false, 'error_code', 'revoked');
  END IF;

  IF v_inv.used_at IS NOT NULL THEN
    RETURN jsonb_build_object('valid', false, 'error_code', 'already_used');
  END IF;

  IF v_inv.expires_at < now() THEN
    RETURN jsonb_build_object('valid', false, 'error_code', 'expired');
  END IF;

  SELECT id INTO v_existing_review
  FROM public.reviews
  WHERE project_id = v_inv.project_id
  LIMIT 1;

  IF v_existing_review IS NOT NULL THEN
    RETURN jsonb_build_object('valid', false, 'error_code', 'already_submitted');
  END IF;

  SELECT id, project_reference, title, service_name, completed_at
  INTO v_project
  FROM public.client_projects
  WHERE id = v_inv.project_id;

  SELECT id, full_name, company_name
  INTO v_customer
  FROM public.customers
  WHERE id = v_inv.customer_id;

  RETURN jsonb_build_object(
    'valid', true,
    'project_reference', v_project.project_reference,
    'project_title', v_project.title,
    'service_name', v_project.service_name,
    'completed_at', v_project.completed_at,
    'customer_name', v_customer.full_name,
    'company_name', v_customer.company_name
  );
END;
$$;

-- 8. Submit customer review via verified token OR active verified portal session
CREATE OR REPLACE FUNCTION public.submit_customer_review(
  p_token_hash text,
  p_session_token_hash text,
  p_rating integer,
  p_testimonial text,
  p_additional_feedback text DEFAULT NULL,
  p_display_name text DEFAULT NULL,
  p_company_name text DEFAULT NULL,
  p_avatar_url text DEFAULT NULL,
  p_publication_consent boolean DEFAULT false
)
RETURNS TABLE (
  ok boolean,
  error_code text,
  review_id uuid,
  customer_id uuid,
  project_id uuid,
  quote_request_id uuid,
  recipient_email text,
  customer_name text,
  project_reference text,
  service_name text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_inv public.review_invitation_tokens%ROWTYPE;
  v_project public.client_projects%ROWTYPE;
  v_customer public.customers%ROWTYPE;
  v_review_id uuid;
  v_status text;
  v_quote_id uuid;
BEGIN
  IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
    RETURN QUERY SELECT false, 'invalid_rating', NULL::uuid, NULL::uuid, NULL::uuid, NULL::uuid, NULL::text, NULL::text, NULL::text, NULL::text;
    RETURN;
  END IF;

  IF char_length(trim(COALESCE(p_testimonial, ''))) < 10 THEN
    RETURN QUERY SELECT false, 'testimonial_too_short', NULL::uuid, NULL::uuid, NULL::uuid, NULL::uuid, NULL::text, NULL::text, NULL::text, NULL::text;
    RETURN;
  END IF;

  IF NULLIF(trim(COALESCE(p_token_hash, '')), '') IS NOT NULL THEN
    SELECT * INTO v_inv
    FROM public.review_invitation_tokens
    WHERE token_hash = p_token_hash
    LIMIT 1;

    IF v_inv.id IS NULL THEN
      RETURN QUERY SELECT false, 'invalid_token', NULL::uuid, NULL::uuid, NULL::uuid, NULL::uuid, NULL::text, NULL::text, NULL::text, NULL::text;
      RETURN;
    END IF;
    IF v_inv.revoked_at IS NOT NULL THEN
      RETURN QUERY SELECT false, 'revoked', NULL::uuid, NULL::uuid, NULL::uuid, NULL::uuid, NULL::text, NULL::text, NULL::text, NULL::text;
      RETURN;
    END IF;
    IF v_inv.used_at IS NOT NULL THEN
      RETURN QUERY SELECT false, 'already_used', NULL::uuid, NULL::uuid, NULL::uuid, NULL::uuid, NULL::text, NULL::text, NULL::text, NULL::text;
      RETURN;
    END IF;
    IF v_inv.expires_at < now() THEN
      RETURN QUERY SELECT false, 'expired', NULL::uuid, NULL::uuid, NULL::uuid, NULL::uuid, NULL::text, NULL::text, NULL::text, NULL::text;
      RETURN;
    END IF;

    SELECT * INTO v_project FROM public.client_projects WHERE id = v_inv.project_id;
    SELECT * INTO v_customer FROM public.customers WHERE id = v_inv.customer_id;
  ELSIF NULLIF(trim(COALESCE(p_session_token_hash, '')), '') IS NOT NULL THEN
    SELECT cv.quote_request_id INTO v_quote_id
    FROM public.customer_verifications cv
    WHERE cv.session_token_hash = p_session_token_hash
      AND cv.verified_at IS NOT NULL
      AND cv.session_expires_at > now()
    ORDER BY cv.verified_at DESC
    LIMIT 1;

    IF v_quote_id IS NULL THEN
      RETURN QUERY SELECT false, 'unauthenticated', NULL::uuid, NULL::uuid, NULL::uuid, NULL::uuid, NULL::text, NULL::text, NULL::text, NULL::text;
      RETURN;
    END IF;

    SELECT * INTO v_project FROM public.client_projects WHERE quote_request_id = v_quote_id LIMIT 1;
    IF v_project.id IS NULL OR v_project.status <> 'completed' THEN
      RETURN QUERY SELECT false, 'project_not_completed', NULL::uuid, NULL::uuid, NULL::uuid, NULL::uuid, NULL::text, NULL::text, NULL::text, NULL::text;
      RETURN;
    END IF;

    SELECT * INTO v_customer FROM public.customers WHERE id = v_project.customer_id;
  ELSE
    RETURN QUERY SELECT false, 'unauthenticated', NULL::uuid, NULL::uuid, NULL::uuid, NULL::uuid, NULL::text, NULL::text, NULL::text, NULL::text;
    RETURN;
  END IF;

  IF EXISTS (SELECT 1 FROM public.reviews WHERE project_id = v_project.id) THEN
    RETURN QUERY SELECT false, 'already_submitted', NULL::uuid, NULL::uuid, NULL::uuid, NULL::uuid, NULL::text, NULL::text, NULL::text, NULL::text;
    RETURN;
  END IF;

  -- Consent governs initial moderation bucket: consented -> pending_review; non-consented -> private_feedback (NEVER auto-published!)
  v_status := CASE WHEN COALESCE(p_publication_consent, false) THEN 'pending_review' ELSE 'private_feedback' END;

  INSERT INTO public.reviews (
    project_id,
    quote_request_id,
    customer_id,
    service_name,
    rating,
    testimonial,
    additional_feedback,
    display_name,
    company_name,
    avatar_url,
    publication_consent,
    status,
    moderation_history
  )
  VALUES (
    v_project.id,
    v_project.quote_request_id,
    v_customer.id,
    v_project.service_name,
    p_rating,
    trim(p_testimonial),
    NULLIF(trim(COALESCE(p_additional_feedback, '')), ''),
    COALESCE(NULLIF(trim(COALESCE(p_display_name, '')), ''), v_customer.full_name),
    COALESCE(NULLIF(trim(COALESCE(p_company_name, '')), ''), v_customer.company_name),
    NULLIF(trim(COALESCE(p_avatar_url, '')), ''),
    COALESCE(p_publication_consent, false),
    v_status,
    jsonb_build_array(
      jsonb_build_object(
        'action', 'submitted',
        'status', v_status,
        'at', now()
      )
    )
  )
  RETURNING id INTO v_review_id;

  -- Consume any active invitation tokens for this project
  UPDATE public.review_invitation_tokens
  SET used_at = now()
  WHERE project_id = v_project.id AND used_at IS NULL;

  RETURN QUERY SELECT
    true,
    NULL::text,
    v_review_id,
    v_customer.id,
    v_project.id,
    v_project.quote_request_id,
    v_customer.email,
    v_customer.full_name,
    v_project.project_reference,
    v_project.service_name;
END;
$$;

-- 9. Outbox Email Queue & Delivery Status RPCs (strictly write-only/idempotent; never exposes rows to anon)
CREATE OR REPLACE FUNCTION public.enqueue_email_notification(
  p_idempotency_key text,
  p_customer_id uuid,
  p_quote_request_id uuid,
  p_project_id uuid,
  p_event_type text,
  p_template_key text,
  p_recipient_email text,
  p_subject text,
  p_payload jsonb DEFAULT '{}'::jsonb
)
RETURNS TABLE (notification_id uuid, duplicate boolean, skipped boolean, skip_reason text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_existing uuid;
  v_tpl record;
  v_prefs record;
  v_id uuid;
  v_skip boolean := false;
  v_reason text := NULL;
BEGIN
  IF NULLIF(trim(COALESCE(p_idempotency_key, '')), '') IS NOT NULL THEN
    SELECT id INTO v_existing
    FROM public.email_notifications
    WHERE idempotency_key = p_idempotency_key
    LIMIT 1;

    IF v_existing IS NOT NULL THEN
      RETURN QUERY SELECT v_existing, true, false, NULL::text;
      RETURN;
    END IF;
  END IF;

  -- Check template enabled & essential status
  SELECT is_enabled, is_essential INTO v_tpl
  FROM public.email_templates
  WHERE template_key = p_template_key
  LIMIT 1;

  IF v_tpl.is_enabled IS FALSE THEN
    v_skip := true;
    v_reason := 'Template disabled by administrator';
  END IF;

  -- Respect non-essential customer communication preferences
  IF NOT v_skip AND p_customer_id IS NOT NULL AND COALESCE(v_tpl.is_essential, true) = false THEN
    SELECT * INTO v_prefs
    FROM public.notification_preferences
    WHERE customer_id = p_customer_id
    LIMIT 1;

    IF v_prefs.id IS NOT NULL THEN
      IF p_template_key = 'milestone_completed' AND v_prefs.milestone_notifications = false THEN
        v_skip := true;
        v_reason := 'Customer opted out of milestone notifications';
      ELSIF p_template_key IN ('project_started', 'project_progress_updated') AND v_prefs.project_updates = false THEN
        v_skip := true;
        v_reason := 'Customer opted out of general project updates';
      ELSIF p_template_key = 'review_invitation' AND v_prefs.review_reminders = false THEN
        v_skip := true;
        v_reason := 'Customer opted out of review invitations';
      END IF;
    END IF;
  END IF;

  INSERT INTO public.email_notifications (
    idempotency_key,
    customer_id,
    quote_request_id,
    project_id,
    event_type,
    template_key,
    recipient_email,
    subject,
    payload,
    status,
    last_error
  )
  VALUES (
    NULLIF(trim(COALESCE(p_idempotency_key, '')), ''),
    p_customer_id,
    p_quote_request_id,
    p_project_id,
    p_event_type,
    p_template_key,
    lower(trim(p_recipient_email)),
    p_subject,
    COALESCE(p_payload, '{}'::jsonb),
    CASE WHEN v_skip THEN 'skipped' ELSE 'pending' END,
    v_reason
  )
  RETURNING id INTO v_id;

  RETURN QUERY SELECT v_id, false, v_skip, v_reason;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_email_send_outcome(
  p_notification_id uuid,
  p_status text,
  p_resend_email_id text DEFAULT NULL,
  p_error text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_attempts integer;
  v_max integer;
BEGIN
  IF p_status NOT IN ('processing', 'sent', 'delivered', 'failed', 'bounced', 'pending') THEN
    RETURN false;
  END IF;

  SELECT attempt_count, max_attempts INTO v_attempts, v_max
  FROM public.email_notifications
  WHERE id = p_notification_id;

  IF v_attempts IS NULL THEN
    RETURN false;
  END IF;

  UPDATE public.email_notifications
  SET
    status = p_status,
    resend_email_id = COALESCE(NULLIF(trim(COALESCE(p_resend_email_id, '')), ''), resend_email_id),
    attempt_count = CASE WHEN p_status IN ('sent', 'failed') THEN attempt_count + 1 ELSE attempt_count END,
    last_error = CASE WHEN p_status IN ('sent', 'delivered') THEN NULL ELSE COALESCE(p_error, last_error) END,
    sent_at = CASE WHEN p_status = 'sent' THEN COALESCE(sent_at, now()) ELSE sent_at END,
    delivered_at = CASE WHEN p_status = 'delivered' THEN COALESCE(delivered_at, now()) ELSE delivered_at END,
    bounced_at = CASE WHEN p_status = 'bounced' THEN COALESCE(bounced_at, now()) ELSE bounced_at END,
    next_retry_at = CASE
      WHEN p_status = 'failed' AND (v_attempts + 1) < v_max THEN now() + ((v_attempts + 1) * interval '5 minutes')
      ELSE NULL
    END,
    updated_at = now()
  WHERE id = p_notification_id;

  RETURN true;
END;
$$;

-- 10. Idempotent Resend webhook status processor (called ONLY after cryptographic Svix signature verification)
CREATE OR REPLACE FUNCTION public.apply_resend_webhook_status(
  p_resend_email_id text,
  p_event_type text,
  p_error text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_new_status text;
  v_updated integer;
BEGIN
  IF NULLIF(trim(COALESCE(p_resend_email_id, '')), '') IS NULL THEN
    RETURN false;
  END IF;

  v_new_status := CASE p_event_type
    WHEN 'email.sent' THEN 'sent'
    WHEN 'email.delivered' THEN 'delivered'
    WHEN 'email.bounced' THEN 'bounced'
    WHEN 'email.delivery_delayed' THEN 'processing'
    WHEN 'email.complained' THEN 'bounced'
    WHEN 'email.failed' THEN 'failed'
    ELSE NULL
  END;

  IF v_new_status IS NULL THEN
    RETURN false;
  END IF;

  UPDATE public.email_notifications
  SET
    -- Never downgrade a delivered status back to sent on out-of-order webhook retries
    status = CASE WHEN status = 'delivered' AND v_new_status = 'sent' THEN status ELSE v_new_status END,
    delivered_at = CASE WHEN v_new_status = 'delivered' THEN COALESCE(delivered_at, now()) ELSE delivered_at END,
    bounced_at = CASE WHEN v_new_status = 'bounced' THEN COALESCE(bounced_at, now()) ELSE bounced_at END,
    last_error = CASE WHEN v_new_status IN ('bounced', 'failed') THEN COALESCE(p_error, p_event_type) ELSE last_error END,
    updated_at = now()
  WHERE resend_email_id = p_resend_email_id;

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated > 0;
END;
$$;

-- Explicit minimal execute grants
REVOKE ALL ON FUNCTION public.create_customer_access_link(text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.consume_customer_access_token(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_verified_customer_portal(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.post_verified_customer_message(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_verified_customer_preferences(text, boolean, boolean, boolean, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.unsubscribe_marketing_by_token(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_review_invitation_preview(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_customer_review(text, text, integer, text, text, text, text, text, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.enqueue_email_notification(text, uuid, uuid, uuid, text, text, text, text, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_email_send_outcome(uuid, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.apply_resend_webhook_status(text, text, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.create_customer_access_link(text, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_customer_access_token(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_verified_customer_portal(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.post_verified_customer_message(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_verified_customer_preferences(text, boolean, boolean, boolean, boolean) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.unsubscribe_marketing_by_token(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_review_invitation_preview(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_customer_review(text, text, integer, text, text, text, text, text, boolean) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enqueue_email_notification(text, uuid, uuid, uuid, text, text, text, text, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_email_send_outcome(uuid, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_resend_webhook_status(text, text, text) TO anon, authenticated;
