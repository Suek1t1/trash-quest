-- Only bucket settings are changed. Existing objects and their URLs are preserved.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('game-assets', 'game-assets', true, 4194304, ARRAY['image/gif', 'image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Public URLs are readable through the public bucket endpoint.
-- SELECT here lets administrators target existing objects for update or removal.
CREATE POLICY game_assets_admin_read ON storage.objects
FOR SELECT TO authenticated
USING (bucket_id = 'game-assets' AND (SELECT private.is_admin()));

CREATE POLICY game_assets_admin_insert ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'game-assets' AND (SELECT private.is_admin()));

CREATE POLICY game_assets_admin_update ON storage.objects
FOR UPDATE TO authenticated
USING (bucket_id = 'game-assets' AND (SELECT private.is_admin()))
WITH CHECK (bucket_id = 'game-assets' AND (SELECT private.is_admin()));

CREATE POLICY game_assets_admin_delete ON storage.objects
FOR DELETE TO authenticated
USING (bucket_id = 'game-assets' AND (SELECT private.is_admin()));
