-- ============================================
-- Artintex — Clientes + Remitos (panel de gestión)
-- Ejecutá TODO en Supabase → SQL Editor → Run
--
-- Requisito previo: SETUP_INICIAL.sql (profiles + is_profile_admin)
-- o al menos tabla profiles y función is_profile_admin().
-- ============================================

-- ---------- 1) CLIENTES ----------
CREATE TABLE IF NOT EXISTS public.clientes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo text,
  razon_social text NOT NULL,
  nombre text,
  telefono text,
  direccion text,
  localidad text,
  numero_cliente text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS clientes_codigo_unique_idx
  ON public.clientes (codigo) WHERE codigo IS NOT NULL AND codigo <> '';

CREATE INDEX IF NOT EXISTS clientes_razon_social_idx ON public.clientes (razon_social);
CREATE INDEX IF NOT EXISTS clientes_codigo_idx ON public.clientes (codigo);

ALTER TABLE public.clientes ENABLE ROW LEVEL SECURITY;

-- Empleados y admin autenticados (gestión interna)
DROP POLICY IF EXISTS "Permitir todas las operaciones en clientes" ON public.clientes;
DROP POLICY IF EXISTS "Usuarios autenticados pueden gestionar clientes" ON public.clientes;
DROP POLICY IF EXISTS "Admin gestiona clientes" ON public.clientes;

CREATE POLICY "Usuarios autenticados gestionan clientes"
ON public.clientes FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

-- ---------- 2) REMITOS (esquema que usa la app actual) ----------
CREATE TABLE IF NOT EXISTS public.remitos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero_comprobante text,
  fecha date NOT NULL DEFAULT CURRENT_DATE,
  nombre text NOT NULL DEFAULT '',
  razon_social text NOT NULL DEFAULT '',
  total numeric(12,2) NOT NULL DEFAULT 0,
  estado text NOT NULL DEFAULT 'borrador'
    CHECK (estado IN ('borrador', 'impreso', 'finalizado', 'anulado')),
  cliente_telefono text,
  cliente_direccion text,
  cliente_colegio text,
  cliente_localidad text,
  cliente_numero_cliente text,
  observaciones text,
  items_data jsonb NOT NULL DEFAULT '[]'::jsonb,
  impreso_por text,
  fecha_impresion timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Si la tabla ya existía con otro esquema, agregar columnas que falten
ALTER TABLE public.remitos ADD COLUMN IF NOT EXISTS fecha date;
ALTER TABLE public.remitos ADD COLUMN IF NOT EXISTS nombre text;
ALTER TABLE public.remitos ADD COLUMN IF NOT EXISTS razon_social text;
ALTER TABLE public.remitos ADD COLUMN IF NOT EXISTS items_data jsonb DEFAULT '[]'::jsonb;
ALTER TABLE public.remitos ADD COLUMN IF NOT EXISTS cliente_telefono text;
ALTER TABLE public.remitos ADD COLUMN IF NOT EXISTS cliente_direccion text;
ALTER TABLE public.remitos ADD COLUMN IF NOT EXISTS cliente_colegio text;
ALTER TABLE public.remitos ADD COLUMN IF NOT EXISTS cliente_localidad text;
ALTER TABLE public.remitos ADD COLUMN IF NOT EXISTS cliente_numero_cliente text;
ALTER TABLE public.remitos ADD COLUMN IF NOT EXISTS observaciones text;
ALTER TABLE public.remitos ADD COLUMN IF NOT EXISTS impreso_por text;
ALTER TABLE public.remitos ADD COLUMN IF NOT EXISTS fecha_impresion timestamptz;
ALTER TABLE public.remitos ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

-- Migrar datos viejos (fecha_emision / cliente_nombre) si existían
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'remitos' AND column_name = 'fecha_emision'
  ) THEN
    UPDATE public.remitos SET fecha = fecha_emision WHERE fecha IS NULL AND fecha_emision IS NOT NULL;
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'remitos' AND column_name = 'cliente_nombre'
  ) THEN
    UPDATE public.remitos SET nombre = cliente_nombre WHERE (nombre IS NULL OR nombre = '') AND cliente_nombre IS NOT NULL;
    UPDATE public.remitos SET razon_social = COALESCE(cliente_razon_social, cliente_nombre)
    WHERE (razon_social IS NULL OR razon_social = '') AND cliente_nombre IS NOT NULL;
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'remitos' AND column_name = 'items'
  ) THEN
    UPDATE public.remitos SET items_data = items WHERE (items_data IS NULL OR items_data = '[]'::jsonb) AND items IS NOT NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS remitos_fecha_idx ON public.remitos (fecha DESC);
CREATE INDEX IF NOT EXISTS remitos_estado_idx ON public.remitos (estado);
CREATE INDEX IF NOT EXISTS remitos_numero_comprobante_idx ON public.remitos (numero_comprobante);
CREATE INDEX IF NOT EXISTS remitos_items_data_idx ON public.remitos USING gin (items_data);

ALTER TABLE public.remitos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir todas las operaciones en remitos" ON public.remitos;
DROP POLICY IF EXISTS "Usuarios autenticados pueden gestionar remitos" ON public.remitos;
DROP POLICY IF EXISTS "Admin gestiona remitos" ON public.remitos;

CREATE POLICY "Usuarios autenticados gestionan remitos"
ON public.remitos FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

-- ---------- 3) Número de comprobante automático al imprimir ----------
CREATE OR REPLACE FUNCTION public.generate_remito_number()
RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
  next_number integer;
  col_fecha text;
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'remitos' AND column_name = 'fecha'
  ) THEN
    col_fecha := 'fecha';
  ELSE
    col_fecha := 'fecha_emision';
  END IF;

  EXECUTE format(
    $q$
    SELECT COALESCE(MAX(CAST(NULLIF(SUBSTRING(numero_comprobante FROM '[0-9]+'), '') AS integer)), 0) + 1
    FROM public.remitos
    WHERE numero_comprobante IS NOT NULL
      AND %I >= DATE_TRUNC('year', CURRENT_DATE)::date
    $q$,
    col_fecha
  ) INTO next_number;

  RETURN LPAD(next_number::text, 8, '0');
END;
$$;

CREATE OR REPLACE FUNCTION public.set_remito_number()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.numero_comprobante IS NULL
     AND (NEW.estado IN ('impreso', 'finalizado')) THEN
    NEW.numero_comprobante := public.generate_remito_number();
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS remitos_set_number_trigger ON public.remitos;
CREATE TRIGGER remitos_set_number_trigger
  BEFORE INSERT OR UPDATE ON public.remitos
  FOR EACH ROW
  EXECUTE FUNCTION public.set_remito_number();

-- ---------- Verificación ----------
SELECT 'clientes' AS tabla, COUNT(*) AS filas FROM public.clientes
UNION ALL
SELECT 'remitos', COUNT(*) FROM public.remitos;

SELECT tablename, policyname, cmd
FROM pg_policies
WHERE schemaname = 'public' AND tablename IN ('clientes', 'remitos')
ORDER BY tablename;
