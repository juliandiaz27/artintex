-- Código SKU de producto (WooCommerce / inventario)
-- Ejecutar en Supabase SQL Editor

ALTER TABLE public.productos ADD COLUMN IF NOT EXISTS sku text;

CREATE INDEX IF NOT EXISTS productos_sku_idx ON public.productos (sku) WHERE sku IS NOT NULL;
