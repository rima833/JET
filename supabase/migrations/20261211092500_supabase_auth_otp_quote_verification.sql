-- JUPLEX Engineering Technologies — Supabase-Only Auth OTP & Magic Link Quotation Verification
-- Strictly enforces email ownership via Supabase Auth (auth.uid() + email_confirmed_at IS NOT NULL).
-- Never trusts a client-supplied email and never grants EXECUTE to anon.

CREATE OR REPLACE FUNCTION public.verify_quote_via_supabase_auth(
  p_session_token_hash text,
  p_reference_number text DEFAULT NULL
)
RETURNS TABLE (verified boolean, error_code text, reference_number text, quote_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_verified_email text;
  v_quote_id uuid;
  v_ref text;
  v_pending_id uuid;
BEGIN
  v_uid := (SELECT auth.uid());
  IF v_uid IS NULL THEN
    RETURN QUERY SELECT false, 'unauthenticated', NULL::text, NULL::uuid;
    RETURN;
  END IF;

  -- Confirm caller's email directly from Supabase Auth (cannot be spoofed by client)
  SELECT lower(trim(u.email))
  INTO v_verified_email
  FROM auth.users u
  WHERE u.id = v_uid
    AND u.email IS NOT NULL
    AND u.email_confirmed_at IS NOT NULL;

  IF v_verified_email IS NULL THEN
    RETURN QUERY SELECT false, 'email_not_verified', NULL::text, NULL::uuid;
    RETURN;
  END IF;

  -- Resolve the matching quotation strictly owned by v_verified_email
  IF NULLIF(trim(COALESCE(p_reference_number, '')), '') IS NOT NULL THEN
    SELECT qr.id, qr.reference_number
    INTO v_quote_id, v_ref
    FROM public.quote_requests qr
    WHERE upper(qr.reference_number) = upper(trim(p_reference_number))
      AND lower(qr.email) = v_verified_email
    LIMIT 1;
  ELSE
    -- Fallback when Supabase Magic Link redirects to Site URL without ?ref= query parameter:
    -- Prefer the most recent pending verification request for this email (last 30 mins),
    -- otherwise fall back to the customer's most recent quotation request.
    SELECT cv.quote_request_id, cv.reference_number
    INTO v_quote_id, v_ref
    FROM public.customer_verifications cv
    WHERE lower(cv.email) = v_verified_email
      AND cv.created_at > now() - interval '30 minutes'
    ORDER BY cv.created_at DESC
    LIMIT 1;

    IF v_quote_id IS NULL THEN
      SELECT qr.id, qr.reference_number
      INTO v_quote_id, v_ref
      FROM public.quote_requests qr
      WHERE lower(qr.email) = v_verified_email
      ORDER BY qr.created_at DESC
      LIMIT 1;
    END IF;
  END IF;

  IF v_quote_id IS NULL THEN
    RETURN QUERY SELECT false, 'quote_not_found', NULL::text, NULL::uuid;
    RETURN;
  END IF;

  -- Consume pending verification record if present, otherwise record the verified session directly
  SELECT cv.id INTO v_pending_id
  FROM public.customer_verifications cv
  WHERE cv.quote_request_id = v_quote_id
    AND lower(cv.email) = v_verified_email
    AND cv.used_at IS NULL
  ORDER BY cv.created_at DESC
  LIMIT 1;

  IF v_pending_id IS NOT NULL THEN
    UPDATE public.customer_verifications
    SET
      verified_at = now(),
      used_at = now(),
      session_token_hash = p_session_token_hash,
      session_expires_at = now() + interval '2 hours'
    WHERE id = v_pending_id;
  ELSE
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
      v_quote_id,
      v_ref,
      v_verified_email,
      'supabase_auth_verified',
      p_session_token_hash,
      now() + interval '10 minutes',
      now(),
      now() + interval '2 hours',
      now()
    );
  END IF;

  RETURN QUERY SELECT true, NULL::text, v_ref, v_quote_id;
END;
$$;

REVOKE ALL ON FUNCTION public.verify_quote_via_supabase_auth(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verify_quote_via_supabase_auth(text, text) TO authenticated;
