-- Allow server-validated review avatar uploads into the scoped `verified/` prefix of `review-avatars`.
-- Server route `/api/reviews/upload-avatar` validates review token or verified portal session + MIME + size before uploading.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'Verified review avatar uploads'
  ) THEN
    CREATE POLICY "Verified review avatar uploads"
      ON storage.objects FOR INSERT TO anon, authenticated
      WITH CHECK (
        bucket_id = 'review-avatars'
        AND name LIKE 'verified/%'
      );
  END IF;
END $$;
