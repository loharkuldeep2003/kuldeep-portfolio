-- ============================================================================
-- Kuldeep Malviya Portfolio — Supabase Storage Migration (002)
-- Setup for 'portfolio-media' bucket and Storage RLS policies
-- ============================================================================

-- 1. Create or update the storage bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'portfolio-media',
  'portfolio-media',
  true,
  104857600, -- 100 MB max file size for images and project showcase videos
  ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/avif',
    'image/svg+xml',
    'video/mp4',
    'video/webm',
    'video/quicktime'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 104857600,
  allowed_mime_types = ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/avif',
    'image/svg+xml',
    'video/mp4',
    'video/webm',
    'video/quicktime'
  ];

-- 2. Storage RLS Policies for 'portfolio-media' bucket

-- Public can view/download all media files in the public bucket
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'objects'
      AND schemaname = 'storage'
      AND policyname = 'Public Access to portfolio-media'
  ) THEN
    CREATE POLICY "Public Access to portfolio-media"
      ON storage.objects FOR SELECT
      TO public
      USING (bucket_id = 'portfolio-media');
  END IF;
END $$;

-- Service role has full permissions to upload, replace and delete media
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'objects'
      AND schemaname = 'storage'
      AND policyname = 'Service Role Upload portfolio-media'
  ) THEN
    CREATE POLICY "Service Role Upload portfolio-media"
      ON storage.objects FOR INSERT
      TO service_role
      WITH CHECK (bucket_id = 'portfolio-media');
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'objects'
      AND schemaname = 'storage'
      AND policyname = 'Service Role Update portfolio-media'
  ) THEN
    CREATE POLICY "Service Role Update portfolio-media"
      ON storage.objects FOR UPDATE
      TO service_role
      USING (bucket_id = 'portfolio-media')
      WITH CHECK (bucket_id = 'portfolio-media');
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'objects'
      AND schemaname = 'storage'
      AND policyname = 'Service Role Delete portfolio-media'
  ) THEN
    CREATE POLICY "Service Role Delete portfolio-media"
      ON storage.objects FOR DELETE
      TO service_role
      USING (bucket_id = 'portfolio-media');
  END IF;
END $$;
