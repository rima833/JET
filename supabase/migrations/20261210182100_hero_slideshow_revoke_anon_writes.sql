-- Explicitly revoke write privileges from anon on hero slideshow tables (defense-in-depth alongside RLS)
REVOKE INSERT, UPDATE, DELETE ON public.hero_slides, public.hero_slideshow_settings FROM anon;
