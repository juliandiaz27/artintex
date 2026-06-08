-- Artintex — columnas de catálogo + pedidos + RLS público
-- Si el proyecto es NUEVO y no existe tabla productos, ejecutá primero: SETUP_INICIAL.sql

-- Crear tabla productos si no existe (proyecto nuevo)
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
  stock integer,
  sku text
);

ALTER TABLE public.productos ENABLE ROW LEVEL SECURITY;

-- Columnas opcionales en productos (ignorar error si ya existen)
ALTER TABLE public.productos ADD COLUMN IF NOT EXISTS activo boolean NOT NULL DEFAULT true;
ALTER TABLE public.productos ADD COLUMN IF NOT EXISTS slug text;
ALTER TABLE public.productos ADD COLUMN IF NOT EXISTS imagen_url text;
ALTER TABLE public.productos ADD COLUMN IF NOT EXISTS categoria text;
ALTER TABLE public.productos ADD COLUMN IF NOT EXISTS stock integer;
ALTER TABLE public.productos ADD COLUMN IF NOT EXISTS sku text;

CREATE UNIQUE INDEX IF NOT EXISTS productos_slug_idx ON public.productos (slug) WHERE slug IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS productos_sku_unique_idx
  ON public.productos (LOWER(TRIM(sku)))
  WHERE sku IS NOT NULL AND TRIM(sku) <> '';
CREATE INDEX IF NOT EXISTS productos_categoria_idx ON public.productos (categoria);
CREATE INDEX IF NOT EXISTS productos_activo_idx ON public.productos (activo) WHERE activo = true;

-- Pedidos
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

-- Lectura pública de productos activos
DROP POLICY IF EXISTS "Público lee productos activos" ON public.productos;
CREATE POLICY "Público lee productos activos"
ON public.productos FOR SELECT
TO anon, authenticated
USING (activo = true);

-- Admin: crear, editar y borrar productos (requiere is_profile_admin() en SETUP_INICIAL.sql)
DROP POLICY IF EXISTS "Admin gestiona productos" ON public.productos;
CREATE POLICY "Admin gestiona productos"
ON public.productos FOR ALL
TO authenticated
USING (public.is_profile_admin())
WITH CHECK (public.is_profile_admin());

-- Cualquiera puede crear pedido (web pública)
DROP POLICY IF EXISTS "Público crea pedidos" ON public.pedidos;
CREATE POLICY "Público crea pedidos"
ON public.pedidos FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "Público crea items de pedido" ON public.pedido_items;
CREATE POLICY "Público crea items de pedido"
ON public.pedido_items FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- Solo admin lee/actualiza pedidos
DROP POLICY IF EXISTS "Admin gestiona pedidos" ON public.pedidos;
CREATE POLICY "Admin gestiona pedidos"
ON public.pedidos FOR ALL
TO authenticated
USING (public.is_profile_admin())
WITH CHECK (public.is_profile_admin());

DROP POLICY IF EXISTS "Admin gestiona pedido items" ON public.pedido_items;
CREATE POLICY "Admin gestiona pedido items"
ON public.pedido_items FOR ALL
TO authenticated
USING (public.is_profile_admin())
WITH CHECK (public.is_profile_admin());
