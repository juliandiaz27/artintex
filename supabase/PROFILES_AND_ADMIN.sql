-- ============================================
-- Tabla de perfiles (roles) para control de acceso
-- Ejecutar en Supabase SQL Editor
-- ============================================

-- Tabla: un registro por usuario de auth.users
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Índice para buscar por rol
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);

-- RLS (usamos función para evitar recursión: políticas que leen profiles dispararían RLS de nuevo)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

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

-- Cada usuario puede leer su propio perfil
CREATE POLICY "Usuarios leen su propio perfil"
ON public.profiles FOR SELECT
TO authenticated
USING (auth.uid() = id);

-- Solo admins pueden ver todos los perfiles
CREATE POLICY "Admins pueden ver todos los perfiles"
ON public.profiles FOR SELECT
TO authenticated
USING (public.is_profile_admin());

-- Solo admins pueden insertar perfiles (nuevos usuarios creados por admin)
CREATE POLICY "Solo admins pueden insertar perfiles"
ON public.profiles FOR INSERT
TO authenticated
WITH CHECK (public.is_profile_admin());

-- Solo admins pueden actualizar perfiles (ej. cambiar rol o limitar acceso)
CREATE POLICY "Solo admins pueden actualizar perfiles"
ON public.profiles FOR UPDATE
TO authenticated
USING (public.is_profile_admin());

-- ============================================
-- Marcar la cuenta administradora de Artintex
-- Reemplazá 'tu@email.com' por el email real del admin

-- ============================================
INSERT INTO public.profiles (id, email, role)
SELECT id, email, 'admin'
FROM auth.users
WHERE email = 'tu@email.com'
ON CONFLICT (id) DO UPDATE SET role = 'admin', email = EXCLUDED.email;
