-- Políticas de Storage para que solo admins suban/editen/borren imágenes de productos.
-- Requiere public.is_profile_admin() (ver PROFILES_AND_ADMIN.sql).
-- Ejecutar en Supabase SQL Editor después de STORAGE_PRODUCTOS.sql

DROP POLICY IF EXISTS "Service sube imágenes productos" ON storage.objects;
DROP POLICY IF EXISTS "Service actualiza imágenes productos" ON storage.objects;
DROP POLICY IF EXISTS "Admins suben imágenes productos" ON storage.objects;
DROP POLICY IF EXISTS "Admins actualizan imágenes productos" ON storage.objects;
DROP POLICY IF EXISTS "Admins eliminan imágenes productos" ON storage.objects;

CREATE POLICY "Admins suben imágenes productos"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'productos' AND public.is_profile_admin());

CREATE POLICY "Admins actualizan imágenes productos"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'productos' AND public.is_profile_admin())
WITH CHECK (bucket_id = 'productos' AND public.is_profile_admin());

CREATE POLICY "Admins eliminan imágenes productos"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'productos' AND public.is_profile_admin());
