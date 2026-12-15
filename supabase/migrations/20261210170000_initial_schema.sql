-- JUPLEX Engineering Technologies - Initial Database Schema
-- Migration 001: Schemas, Tables, Sequences, Functions, Triggers, Indexes, Realtime

-- 1. Create private schema for internal security helpers (not exposed via Data API)
CREATE SCHEMA IF NOT EXISTS private;

-- Revoke default public access on private schema
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated;

-- 2. Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 3. Sequences for human-readable reference numbers
CREATE SEQUENCE IF NOT EXISTS public.enquiry_ref_seq START 1001;
CREATE SEQUENCE IF NOT EXISTS public.quote_ref_seq START 1001;

-- 4. Profiles table (linked to auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  email text NOT NULL,
  role text NOT NULL DEFAULT 'viewer' CHECK (role IN ('admin', 'editor', 'viewer')),
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);

CREATE TRIGGER set_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Helper role functions in private schema (SECURITY DEFINER to safely inspect profiles without RLS recursion)
CREATE OR REPLACE FUNCTION private.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.role
  FROM public.profiles p
  WHERE p.id = (SELECT auth.uid())
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(private.current_user_role() = 'admin', false);
$$;

CREATE OR REPLACE FUNCTION private.is_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(private.current_user_role() IN ('admin', 'editor'), false);
$$;

REVOKE ALL ON FUNCTION private.current_user_role() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_staff() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.current_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_staff() TO authenticated;

-- Auto-create profile on auth.users signup (ALWAYS assigns non-privileged 'viewer' role; never trusts user_metadata role)
CREATE OR REPLACE FUNCTION private.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''), split_part(COALESCE(NEW.email, ''), '@', 1)),
    COALESCE(NEW.email, ''),
    'viewer'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION private.handle_new_user();

-- Prevent users from changing their own role or escalating privileges
CREATE OR REPLACE FUNCTION private.prevent_role_self_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- Allow postgres / service_role direct SQL administration
  IF current_user IN ('postgres', 'supabase_admin', 'service_role') OR auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF NOT private.is_admin() THEN
      RAISE EXCEPTION 'Only administrators can change user roles.';
    END IF;
    IF OLD.id = (SELECT auth.uid()) THEN
      RAISE EXCEPTION 'Users cannot change their own role.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER guard_profiles_role_change
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION private.prevent_role_self_escalation();

-- 5. Services table
CREATE TABLE IF NOT EXISTS public.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(trim(title)) >= 2),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  category text NOT NULL CHECK (category IN (
    'Technology & IT Services',
    'Graphics & Multimedia',
    'Printing & Customisation',
    'Digital Development'
  )),
  short_description text NOT NULL,
  full_description text NOT NULL,
  image_url text,
  icon text NOT NULL DEFAULT 'Cpu',
  features jsonb NOT NULL DEFAULT '[]'::jsonb,
  benefits jsonb NOT NULL DEFAULT '[]'::jsonb,
  use_cases jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_featured boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0,
  seo_title text,
  seo_description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_services_published_order ON public.services(is_published, display_order, created_at);
CREATE INDEX IF NOT EXISTS idx_services_category ON public.services(category);
CREATE INDEX IF NOT EXISTS idx_services_featured ON public.services(is_featured) WHERE is_published = true;

CREATE TRIGGER set_services_updated_at
  BEFORE UPDATE ON public.services
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 6. Projects (Portfolio) table
CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(trim(title)) >= 2),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  category text NOT NULL CHECK (category IN (
    'Technology & IT Services',
    'Graphics & Multimedia',
    'Printing & Customisation',
    'Digital Development'
  )),
  description text NOT NULL,
  cover_image text,
  gallery jsonb NOT NULL DEFAULT '[]'::jsonb,
  completion_date date,
  is_sample boolean NOT NULL DEFAULT false,
  is_featured boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_projects_published_date ON public.projects(is_published, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_projects_category ON public.projects(category);
CREATE INDEX IF NOT EXISTS idx_projects_featured ON public.projects(is_featured) WHERE is_published = true;

CREATE TRIGGER set_projects_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 7. Enquiries table
CREATE TABLE IF NOT EXISTS public.enquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_number text NOT NULL UNIQUE,
  full_name text NOT NULL CHECK (char_length(trim(full_name)) >= 2 AND char_length(full_name) <= 120),
  email text NOT NULL CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' AND char_length(email) <= 180),
  phone text NOT NULL CHECK (char_length(trim(phone)) >= 7 AND char_length(phone) <= 40),
  subject text NOT NULL CHECK (char_length(trim(subject)) >= 3 AND char_length(subject) <= 200),
  message text NOT NULL CHECK (char_length(trim(message)) >= 10 AND char_length(message) <= 5000),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'resolved', 'closed')),
  internal_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_enquiries_status_created ON public.enquiries(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_enquiries_created ON public.enquiries(created_at DESC);

CREATE OR REPLACE FUNCTION public.assign_enquiry_reference()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.reference_number IS NULL OR trim(NEW.reference_number) = '' THEN
    NEW.reference_number := 'JUP-ENQ-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.enquiry_ref_seq')::text, 4, '0');
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER set_enquiry_reference
  BEFORE INSERT ON public.enquiries
  FOR EACH ROW EXECUTE FUNCTION public.assign_enquiry_reference();

CREATE TRIGGER set_enquiries_updated_at
  BEFORE UPDATE ON public.enquiries
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 8. Quote requests table
CREATE TABLE IF NOT EXISTS public.quote_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_number text NOT NULL UNIQUE,
  full_name text NOT NULL CHECK (char_length(trim(full_name)) >= 2 AND char_length(full_name) <= 120),
  company_name text CHECK (company_name IS NULL OR char_length(company_name) <= 150),
  email text NOT NULL CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' AND char_length(email) <= 180),
  phone text NOT NULL CHECK (char_length(trim(phone)) >= 7 AND char_length(phone) <= 40),
  service_id uuid REFERENCES public.services(id) ON DELETE SET NULL,
  service_name text,
  project_description text NOT NULL CHECK (char_length(trim(project_description)) >= 15 AND char_length(project_description) <= 6000),
  estimated_budget text CHECK (estimated_budget IS NULL OR char_length(estimated_budget) <= 100),
  preferred_contact_method text NOT NULL DEFAULT 'phone' CHECK (preferred_contact_method IN ('phone', 'whatsapp', 'email')),
  preferred_completion_date date,
  attachment_path text,
  attachment_name text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'quoted', 'accepted', 'rejected')),
  quoted_amount numeric(14, 2) CHECK (quoted_amount IS NULL OR quoted_amount >= 0),
  internal_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_quotes_status_created ON public.quote_requests(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_quotes_service_id ON public.quote_requests(service_id);
CREATE INDEX IF NOT EXISTS idx_quotes_created ON public.quote_requests(created_at DESC);

CREATE OR REPLACE FUNCTION public.assign_quote_reference()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.reference_number IS NULL OR trim(NEW.reference_number) = '' THEN
    NEW.reference_number := 'JUP-QT-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.quote_ref_seq')::text, 4, '0');
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER set_quote_reference
  BEFORE INSERT ON public.quote_requests
  FOR EACH ROW EXECUTE FUNCTION public.assign_quote_reference();

CREATE TRIGGER set_quote_requests_updated_at
  BEFORE UPDATE ON public.quote_requests
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 9. Testimonials table
CREATE TABLE IF NOT EXISTS public.testimonials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name text NOT NULL CHECK (char_length(trim(customer_name)) >= 2),
  company_name text,
  testimonial text NOT NULL CHECK (char_length(trim(testimonial)) >= 10),
  rating integer NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  image_url text,
  is_published boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_testimonials_published_order ON public.testimonials(is_published, display_order);

CREATE TRIGGER set_testimonials_updated_at
  BEFORE UPDATE ON public.testimonials
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 10. Site settings table
CREATE TABLE IF NOT EXISTS public.site_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key text NOT NULL UNIQUE,
  setting_value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_site_settings_updated_at
  BEFORE UPDATE ON public.site_settings
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 11. Admin activity logs table (audit trail)
CREATE TABLE IF NOT EXISTS public.admin_activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_email text,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  summary text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_created ON public.admin_activity_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_actor ON public.admin_activity_logs(actor_id);

-- 12. Secure submission RPCs that return ONLY the generated reference number without exposing SELECT access to anon
CREATE OR REPLACE FUNCTION public.submit_enquiry(
  p_full_name text,
  p_email text,
  p_phone text,
  p_subject text,
  p_message text
)
RETURNS TABLE (reference_number text, created_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_ref text;
  v_created timestamptz;
BEGIN
  INSERT INTO public.enquiries (
    reference_number,
    full_name,
    email,
    phone,
    subject,
    message,
    status,
    internal_notes
  )
  VALUES (
    '',
    trim(p_full_name),
    lower(trim(p_email)),
    trim(p_phone),
    trim(p_subject),
    trim(p_message),
    'new',
    NULL
  )
  RETURNING enquiries.reference_number, enquiries.created_at
  INTO v_ref, v_created;

  RETURN QUERY SELECT v_ref, v_created;
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_quote_request(
  p_full_name text,
  p_company_name text,
  p_email text,
  p_phone text,
  p_service_id uuid,
  p_service_name text,
  p_project_description text,
  p_estimated_budget text,
  p_preferred_contact_method text,
  p_preferred_completion_date date,
  p_attachment_path text,
  p_attachment_name text
)
RETURNS TABLE (reference_number text, created_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_ref text;
  v_created timestamptz;
  v_resolved_service_name text;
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
    service_name,
    project_description,
    estimated_budget,
    preferred_contact_method,
    preferred_completion_date,
    attachment_path,
    attachment_name,
    status,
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
    COALESCE(v_resolved_service_name, NULLIF(trim(COALESCE(p_service_name, '')), ''), 'General Engineering / Custom Service'),
    trim(p_project_description),
    NULLIF(trim(COALESCE(p_estimated_budget, '')), ''),
    COALESCE(NULLIF(trim(COALESCE(p_preferred_contact_method, '')), ''), 'phone'),
    p_preferred_completion_date,
    NULLIF(trim(COALESCE(p_attachment_path, '')), ''),
    NULLIF(trim(COALESCE(p_attachment_name, '')), ''),
    'pending',
    NULL,
    NULL
  )
  RETURNING quote_requests.reference_number, quote_requests.created_at
  INTO v_ref, v_created;

  RETURN QUERY SELECT v_ref, v_created;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_enquiry(text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_enquiry(text, text, text, text, text) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.submit_quote_request(text, text, text, text, uuid, text, text, text, text, date, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_quote_request(text, text, text, text, uuid, text, text, text, text, date, text, text) TO anon, authenticated;

-- 13. Enable Supabase Realtime for live admin updates on enquiries and quote_requests
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'enquiries'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.enquiries;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'quote_requests'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.quote_requests;
  END IF;
END;
$$;
