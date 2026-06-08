-- Si "Añadir producto" guarda pero falla con error de permisos (RLS), ejecutá esto en Supabase SQL Editor.
-- Requiere haber ejecutado antes SETUP_INICIAL.sql (función is_profile_admin).

DROP POLICY IF EXISTS "Admin gestiona productos" ON public.productos;
CREATE POLICY "Admin gestiona productos"
ON public.productos FOR ALL
TO authenticated
USING (public.is_profile_admin())
WITH CHECK (public.is_profile_admin());

ALTER TABLE public.productos ADD COLUMN IF NOT EXISTS descripcion text;
ALTER TABLE public.productos ADD COLUMN IF NOT EXISTS sku text;
