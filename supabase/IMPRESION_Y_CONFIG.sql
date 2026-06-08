-- Registro de impresión (quién y cuándo imprimió el remito)
-- Ejecutar en Supabase SQL Editor si querés usar la función "Impreso por" en remitos.

ALTER TABLE public.remitos
  ADD COLUMN IF NOT EXISTS impreso_por text,
  ADD COLUMN IF NOT EXISTS fecha_impresion timestamptz;

COMMENT ON COLUMN public.remitos.impreso_por IS 'Email del usuario que imprimió el remito';
COMMENT ON COLUMN public.remitos.fecha_impresion IS 'Fecha y hora en que se imprimió';

-- Opcional: si tu tabla solo tiene fecha_emision y querés unificar con "fecha", descomentá:
-- ALTER TABLE public.remitos ADD COLUMN IF NOT EXISTS fecha date;
-- UPDATE public.remitos SET fecha = fecha_emision WHERE fecha IS NULL AND fecha_emision IS NOT NULL;
