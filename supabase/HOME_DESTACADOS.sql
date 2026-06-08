-- Productos destacados en la página de inicio
-- Ejecutar en Supabase SQL Editor

ALTER TABLE public.productos ADD COLUMN IF NOT EXISTS home_nuevos boolean NOT NULL DEFAULT false;
ALTER TABLE public.productos ADD COLUMN IF NOT EXISTS home_mas_vendido boolean NOT NULL DEFAULT false;
ALTER TABLE public.productos ADD COLUMN IF NOT EXISTS home_orden integer;

CREATE INDEX IF NOT EXISTS productos_home_nuevos_idx ON public.productos (home_nuevos) WHERE home_nuevos = true;
CREATE INDEX IF NOT EXISTS productos_home_mas_vendido_idx ON public.productos (home_mas_vendido) WHERE home_mas_vendido = true;
