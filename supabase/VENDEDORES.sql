-- Vendedores (carrito web + WhatsApp por vendedor)
-- Requisito: SETUP_INICIAL.sql (función is_profile_admin)
-- Ejecutar en Supabase → SQL Editor

CREATE TABLE IF NOT EXISTS public.vendedores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  nombre text NOT NULL,
  telefono_whatsapp text NOT NULL,
  activo boolean NOT NULL DEFAULT true,
  orden integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS vendedores_activo_orden_idx
  ON public.vendedores (orden ASC, nombre ASC)
  WHERE activo = true;

ALTER TABLE public.vendedores ENABLE ROW LEVEL SECURITY;

-- Tienda pública: solo vendedores activos
DROP POLICY IF EXISTS "Público lee vendedores activos" ON public.vendedores;
CREATE POLICY "Público lee vendedores activos"
ON public.vendedores FOR SELECT
TO anon, authenticated
USING (activo = true);

-- Panel admin: alta, edición y baja
DROP POLICY IF EXISTS "Admin gestiona vendedores" ON public.vendedores;
CREATE POLICY "Admin gestiona vendedores"
ON public.vendedores FOR ALL
TO authenticated
USING (public.is_profile_admin())
WITH CHECK (public.is_profile_admin());

-- Datos iniciales (misma lista que tenía el código)
INSERT INTO public.vendedores (slug, nombre, telefono_whatsapp, orden) VALUES
  ('sandro', 'Sandro', '5491167912761', 10),
  ('agustin', 'Agustín', '5491167348599', 20),
  ('paula', 'Paula', '5491136047323', 30),
  ('jonatan', 'Jonatan', '5491154283522', 40),
  ('mauricio', 'Mauricio', '5491176444703', 50),
  ('franchesco', 'Franchesco', '5491163740158', 60),
  ('ezequiel', 'Ezequiel', '5491176596743', 70)
ON CONFLICT (slug) DO NOTHING;
