-- Cuentas Corrientes: movimientos que no son facturas (facturas = remitos finalizados/impresos).
-- Ejecutar en Supabase SQL Editor.
-- Las facturas se derivan de la tabla remitos; esta tabla solo almacena:
-- recibo (pago), nota_credito, ajuste_debito, ajuste_credito.

-- Tabla de movimientos de cuenta corriente (pagos, NC, ajustes)
CREATE TABLE IF NOT EXISTS public.cc_movimientos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id uuid NOT NULL REFERENCES public.clientes(id) ON DELETE CASCADE,
  tipo text NOT NULL CHECK (tipo IN ('recibo', 'nota_credito', 'ajuste_debito', 'ajuste_credito')),
  numero text,
  fecha date NOT NULL DEFAULT CURRENT_DATE,
  monto decimal(12,2) NOT NULL,
  observaciones text,
  created_at timestamptz DEFAULT now()
);

COMMENT ON TABLE public.cc_movimientos IS 'Pagos (recibos), notas de crédito y ajustes. Las facturas se derivan de remitos.';
COMMENT ON COLUMN public.cc_movimientos.monto IS 'Recibo/NC/ajuste_credito: positivo, se resta del saldo. Ajuste_debito: positivo, se suma al saldo.';

CREATE INDEX IF NOT EXISTS cc_movimientos_cliente_id_idx ON public.cc_movimientos (cliente_id);
CREATE INDEX IF NOT EXISTS cc_movimientos_fecha_idx ON public.cc_movimientos (fecha DESC);

ALTER TABLE public.cc_movimientos ENABLE ROW LEVEL SECURITY;

-- Política: mismos usuarios autenticados que pueden ver clientes/remitos
CREATE POLICY "Usuarios autenticados pueden ver cc_movimientos"
  ON public.cc_movimientos FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Solo admins pueden insertar/actualizar/borrar cc_movimientos"
  ON public.cc_movimientos FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );

-- Vincular recibo al remito (pagos marcados desde la lista de remitos)
ALTER TABLE public.cc_movimientos
  ADD COLUMN IF NOT EXISTS remito_id uuid REFERENCES public.remitos(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS cc_movimientos_remito_id_idx ON public.cc_movimientos (remito_id)
  WHERE remito_id IS NOT NULL;

COMMENT ON COLUMN public.cc_movimientos.remito_id IS 'Si el recibo se generó al marcar "Pago" en un remito, apunta a ese remito.';

-- Un solo recibo por remito (evita duplicados al marcar pago dos veces)
CREATE UNIQUE INDEX IF NOT EXISTS cc_movimientos_remito_recibo_unique
  ON public.cc_movimientos (remito_id)
  WHERE remito_id IS NOT NULL AND tipo = 'recibo';
