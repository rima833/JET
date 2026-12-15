-- JUPLEX Engineering Technologies - Row Level Security & Storage Policies
-- Migration 002: Enable RLS, Explicit Grants, Role-Based Policies, Storage Buckets

-- 1. Enable RLS on all public tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quote_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_activity_logs ENABLE ROW LEVEL SECURITY;

-- 2. Explicit table privileges (least privilege)
GRANT SELECT ON public.services, public.projects, public.testimonials, public.site_settings TO anon, authenticated;
GRANT INSERT ON public.enquiries, public.quote_requests TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.services, public.projects, public.testimonials, public.site_settings TO authenticated;
GRANT SELECT, UPDATE, DELETE ON public.enquiries, public.quote_requests TO authenticated;
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT ON public.admin_activity_logs TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.enquiry_ref_seq, public.quote_ref_seq TO anon, authenticated;

-- 3. Profiles RLS policies
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = id);

CREATE POLICY "Admins can view all profiles"
  ON public.profiles FOR SELECT
  TO authenticated
  USING ((SELECT private.is_admin()));

CREATE POLICY "Users can update own profile details"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

CREATE POLICY "Admins can update any profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

-- 4. Services RLS policies
CREATE POLICY "Public can read published services"
  ON public.services FOR SELECT
  TO anon, authenticated
  USING (is_published = true);

CREATE POLICY "Staff can read all services"
  ON public.services FOR SELECT
  TO authenticated
  USING ((SELECT private.is_staff()));

CREATE POLICY "Staff can create services"
  ON public.services FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT private.is_staff()));

CREATE POLICY "Staff can update services"
  ON public.services FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_staff()))
  WITH CHECK ((SELECT private.is_staff()));

CREATE POLICY "Admins can delete services"
  ON public.services FOR DELETE
  TO authenticated
  USING ((SELECT private.is_admin()));

-- 5. Projects RLS policies
CREATE POLICY "Public can read published projects"
  ON public.projects FOR SELECT
  TO anon, authenticated
  USING (is_published = true);

CREATE POLICY "Staff can read all projects"
  ON public.projects FOR SELECT
  TO authenticated
  USING ((SELECT private.is_staff()));

CREATE POLICY "Staff can create projects"
  ON public.projects FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT private.is_staff()));

CREATE POLICY "Staff can update projects"
  ON public.projects FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_staff()))
  WITH CHECK ((SELECT private.is_staff()));

CREATE POLICY "Admins can delete projects"
  ON public.projects FOR DELETE
  TO authenticated
  USING ((SELECT private.is_admin()));

-- 6. Enquiries RLS policies (NO anon SELECT/UPDATE/DELETE!)
CREATE POLICY "Public can submit validated enquiries"
  ON public.enquiries FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    status = 'new'
    AND internal_notes IS NULL
    AND char_length(trim(full_name)) >= 2
    AND char_length(trim(message)) >= 10
  );

CREATE POLICY "Staff can view all enquiries"
  ON public.enquiries FOR SELECT
  TO authenticated
  USING ((SELECT private.is_staff()));

CREATE POLICY "Staff can update enquiries"
  ON public.enquiries FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_staff()))
  WITH CHECK ((SELECT private.is_staff()));

CREATE POLICY "Admins can delete enquiries"
  ON public.enquiries FOR DELETE
  TO authenticated
  USING ((SELECT private.is_admin()));

-- 7. Quote requests RLS policies (NO anon SELECT/UPDATE/DELETE!)
CREATE POLICY "Public can submit validated quote requests"
  ON public.quote_requests FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    status = 'pending'
    AND quoted_amount IS NULL
    AND internal_notes IS NULL
    AND char_length(trim(full_name)) >= 2
    AND char_length(trim(project_description)) >= 15
  );

CREATE POLICY "Staff can view all quote requests"
  ON public.quote_requests FOR SELECT
  TO authenticated
  USING ((SELECT private.is_staff()));

CREATE POLICY "Staff can update quote requests"
  ON public.quote_requests FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_staff()))
  WITH CHECK ((SELECT private.is_staff()));

CREATE POLICY "Admins can delete quote requests"
  ON public.quote_requests FOR DELETE
  TO authenticated
  USING ((SELECT private.is_admin()));

-- 8. Testimonials RLS policies
CREATE POLICY "Public can read published testimonials"
  ON public.testimonials FOR SELECT
  TO anon, authenticated
  USING (is_published = true);

CREATE POLICY "Staff can read all testimonials"
  ON public.testimonials FOR SELECT
  TO authenticated
  USING ((SELECT private.is_staff()));

CREATE POLICY "Staff can create testimonials"
  ON public.testimonials FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT private.is_staff()));

CREATE POLICY "Staff can update testimonials"
  ON public.testimonials FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_staff()))
  WITH CHECK ((SELECT private.is_staff()));

CREATE POLICY "Admins can delete testimonials"
  ON public.testimonials FOR DELETE
  TO authenticated
  USING ((SELECT private.is_admin()));

-- 9. Site settings RLS policies
CREATE POLICY "Public can read site settings"
  ON public.site_settings FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Admins can insert site settings"
  ON public.site_settings FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "Admins can update site settings"
  ON public.site_settings FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "Admins can delete site settings"
  ON public.site_settings FOR DELETE
  TO authenticated
  USING ((SELECT private.is_admin()));

-- 10. Admin activity logs RLS policies
CREATE POLICY "Staff can view activity logs"
  ON public.admin_activity_logs FOR SELECT
  TO authenticated
  USING ((SELECT private.is_staff()));

CREATE POLICY "Staff can create activity logs"
  ON public.admin_activity_logs FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.is_staff())
    AND (actor_id IS NULL OR actor_id = (SELECT auth.uid()))
  );

-- 11. Storage buckets
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'portfolio-images',
    'portfolio-images',
    true,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
  ),
  (
    'service-images',
    'service-images',
    true,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
  ),
  (
    'site-assets',
    'site-assets',
    true,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/svg+xml']
  ),
  (
    'quote-attachments',
    'quote-attachments',
    false,
    10485760,
    ARRAY[
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/zip'
    ]
  )
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 12. Storage object RLS policies
-- Public buckets: public read, staff upload/update, admin delete
CREATE POLICY "Public read for public media buckets"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id IN ('portfolio-images', 'service-images', 'site-assets'));

CREATE POLICY "Staff upload to public media buckets"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id IN ('portfolio-images', 'service-images', 'site-assets')
    AND (SELECT private.is_staff())
  );

CREATE POLICY "Staff update public media buckets"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id IN ('portfolio-images', 'service-images', 'site-assets')
    AND (SELECT private.is_staff())
  )
  WITH CHECK (
    bucket_id IN ('portfolio-images', 'service-images', 'site-assets')
    AND (SELECT private.is_staff())
  );

CREATE POLICY "Admins delete public media buckets"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id IN ('portfolio-images', 'service-images', 'site-assets')
    AND (SELECT private.is_admin())
  );

-- Private bucket: quote-attachments (anon can only upload into submissions/ path; NO anon read/update/delete!)
CREATE POLICY "Visitors can upload quote attachments"
  ON storage.objects FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    bucket_id = 'quote-attachments'
    AND name LIKE 'submissions/%'
  );

CREATE POLICY "Staff can read quote attachments"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'quote-attachments'
    AND (SELECT private.is_staff())
  );

CREATE POLICY "Admins can delete quote attachments"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'quote-attachments'
    AND (SELECT private.is_admin())
  );
