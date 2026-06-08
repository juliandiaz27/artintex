-- ============================================
-- Artintex — setup completo (proyecto nuevo)
-- Pegá TODO en Supabase → SQL Editor → Run (una sola vez)
-- Después: STORAGE_PRODUCTOS.sql y crear usuario admin
-- ============================================

-- ---------- 1) Perfiles y función admin ----------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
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

DROP POLICY IF EXISTS "Usuarios leen su propio perfil" ON public.profiles;
CREATE POLICY "Usuarios leen su propio perfil"
ON public.profiles FOR SELECT TO authenticated
USING (auth.uid() = id);

DROP POLICY IF EXISTS "Admins pueden ver todos los perfiles" ON public.profiles;
CREATE POLICY "Admins pueden ver todos los perfiles"
ON public.profiles FOR SELECT TO authenticated
USING (public.is_profile_admin());

-- ---------- 2) Tabla productos ----------
CREATE TABLE IF NOT EXISTS public.productos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  detalle text NOT NULL,
  marca text,
  precio numeric(12,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  activo boolean NOT NULL DEFAULT true,
  slug text,
  imagen_url text,
  categoria text,
  stock integer
);

CREATE INDEX IF NOT EXISTS productos_detalle_idx ON public.productos (detalle);
CREATE UNIQUE INDEX IF NOT EXISTS productos_slug_idx ON public.productos (slug) WHERE slug IS NOT NULL;
CREATE INDEX IF NOT EXISTS productos_categoria_idx ON public.productos (categoria);
CREATE INDEX IF NOT EXISTS productos_activo_idx ON public.productos (activo) WHERE activo = true;

ALTER TABLE public.productos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Público lee productos activos" ON public.productos;
CREATE POLICY "Público lee productos activos"
ON public.productos FOR SELECT
TO anon, authenticated
USING (activo = true);

DROP POLICY IF EXISTS "Admin gestiona productos" ON public.productos;
CREATE POLICY "Admin gestiona productos"
ON public.productos FOR ALL
TO authenticated
USING (public.is_profile_admin())
WITH CHECK (public.is_profile_admin());

-- ---------- 3) Pedidos ----------
CREATE TABLE IF NOT EXISTS public.pedidos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  nombre text NOT NULL,
  forma_pago text NOT NULL,
  direccion text,
  observaciones text,
  vendedor text,
  telefono_cliente text,
  total numeric(12,2) NOT NULL,
  mensaje_whatsapp text,
  estado text NOT NULL DEFAULT 'pendiente'
);

CREATE TABLE IF NOT EXISTS public.pedido_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id uuid NOT NULL REFERENCES public.pedidos(id) ON DELETE CASCADE,
  producto_id uuid REFERENCES public.productos(id) ON DELETE SET NULL,
  cantidad integer NOT NULL CHECK (cantidad > 0),
  detalle text NOT NULL,
  precio_unitario numeric(12,2) NOT NULL,
  subtotal numeric(12,2) NOT NULL,
  orden integer NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS pedido_items_pedido_id_idx ON public.pedido_items (pedido_id);

ALTER TABLE public.pedidos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pedido_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Público crea pedidos" ON public.pedidos;
CREATE POLICY "Público crea pedidos"
ON public.pedidos FOR INSERT TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "Público crea items de pedido" ON public.pedido_items;
CREATE POLICY "Público crea items de pedido"
ON public.pedido_items FOR INSERT TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "Admin gestiona pedidos" ON public.pedidos;
CREATE POLICY "Admin gestiona pedidos"
ON public.pedidos FOR ALL TO authenticated
USING (public.is_profile_admin())
WITH CHECK (public.is_profile_admin());

DROP POLICY IF EXISTS "Admin gestiona pedido items" ON public.pedido_items;
CREATE POLICY "Admin gestiona pedido items"
ON public.pedido_items FOR ALL TO authenticated
USING (public.is_profile_admin())
WITH CHECK (public.is_profile_admin());
