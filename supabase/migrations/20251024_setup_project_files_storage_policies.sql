-- Setup RLS policies for project-files storage bucket
-- Run this in Supabase SQL Editor after creating the bucket

-- Policy: Allow authenticated users to upload their own files
CREATE POLICY "Allow authenticated users to upload their own files"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'project-files' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- Policy: Allow users to update their own files
CREATE POLICY "Allow users to update their own files"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'project-files' AND
  (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'project-files' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- Policy: Allow users to delete their own files
CREATE POLICY "Allow users to delete their own files"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'project-files' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- Policy: Allow public read access to all project files
CREATE POLICY "Allow public read access to all project files"
ON storage.objects
FOR SELECT
TO public
USING (
  bucket_id = 'project-files'
);
