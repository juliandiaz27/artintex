-- Descripción larga (opcional) para fichas de producto
ALTER TABLE public.productos ADD COLUMN IF NOT EXISTS descripcion text;
