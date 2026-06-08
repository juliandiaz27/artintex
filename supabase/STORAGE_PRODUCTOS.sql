-- Bucket público para fotos de productos (ejecutar en Supabase SQL Editor)

INSERT INTO storage.buckets (id, name, public)
VALUES ('productos', 'productos', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Lectura pública
DROP POLICY IF EXISTS "Público lee imágenes productos" ON storage.objects;
CREATE POLICY "Público lee imágenes productos"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'productos');

-- Subida: service role o admin (ajustar según tu setup)
DROP POLICY IF EXISTS "Service sube imágenes productos" ON storage.objects;
CREATE POLICY "Service sube imágenes productos"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'productos');

DROP POLICY IF EXISTS "Service actualiza imágenes productos" ON storage.objects;
CREATE POLICY "Service actualiza imágenes productos"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'productos');
