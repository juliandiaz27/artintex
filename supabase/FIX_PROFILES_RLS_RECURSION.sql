-- ============================================
-- FIX: Las políticas de profiles que hacían
-- EXISTS (SELECT ... FROM profiles) causaban
-- recursión en RLS y error 500 en la API.
-- Solución: función SECURITY DEFINER que
-- lee profiles sin pasar por RLS.
-- ============================================
-- Ejecutar en Supabase → SQL Editor

-- 1) Función que indica si el usuario actual es admin (no dispara RLS al leer profiles)
CREATE OR REPLACE FUNCTION public.is_profile_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- 2) Eliminar políticas que causaban recursión
DROP POLICY IF EXISTS "Admins pueden ver todos los perfiles" ON public.profiles;
DROP POLICY IF EXISTS "Solo admins pueden insertar perfiles" ON public.profiles;
DROP POLICY IF EXISTS "Solo admins pueden actualizar perfiles" ON public.profiles;

-- 3) Recrear políticas usando la función (sin leer profiles dentro de RLS)
CREATE POLICY "Admins pueden ver todos los perfiles"
ON public.profiles FOR SELECT
TO authenticated
USING (public.is_profile_admin());

CREATE POLICY "Solo admins pueden insertar perfiles"
ON public.profiles FOR INSERT
TO authenticated
WITH CHECK (public.is_profile_admin());

CREATE POLICY "Solo admins pueden actualizar perfiles"
ON public.profiles FOR UPDATE
TO authenticated
USING (public.is_profile_admin());
