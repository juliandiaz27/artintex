-- Normaliza teléfono en pedidos (consulta "Mis pedidos" y clientes web)
-- Ejecutar en Supabase → SQL Editor

ALTER TABLE public.pedidos ADD COLUMN IF NOT EXISTS telefono_norm text;

CREATE INDEX IF NOT EXISTS pedidos_telefono_norm_idx ON public.pedidos (telefono_norm);

-- Rellenar pedidos existentes (solo dígitos)
UPDATE public.pedidos
SET telefono_norm = regexp_replace(coalesce(telefono_cliente, ''), '\D', '', 'g')
WHERE telefono_norm IS NULL AND telefono_cliente IS NOT NULL AND telefono_cliente <> '';
