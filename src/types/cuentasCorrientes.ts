/**
 * Tipos para el módulo Cuentas Corrientes.
 * Facturas = remitos finalizados/impresos (débito).
 * Recibos, NC y ajustes = tabla cc_movimientos.
 */

export type CCTipoMovimiento = 'recibo' | 'nota_credito' | 'ajuste_debito' | 'ajuste_credito';

export interface CCMovimiento {
  id: string;
  cliente_id: string;
  tipo: CCTipoMovimiento;
  numero: string | null;
  fecha: string;
  monto: number;
  observaciones: string | null;
  created_at: string;
  /** Recibo generado desde lista de remitos */
  remito_id?: string | null;
}

export interface CCMovimientoInput {
  cliente_id: string;
  tipo: CCTipoMovimiento;
  numero?: string;
  fecha: string;
  monto: number;
  observaciones?: string;
  remito_id?: string | null;
}

/** Fila de resumen por cliente para la tabla principal */
export interface ClienteSaldo {
  cliente_id: string;
  nombre: string;
  razon_social: string;
  saldo_total: number;
  saldo_vencido: number;
  saldo_corriente: number;
  bucket_0_30: number;
  bucket_31_60: number;
  bucket_61_90: number;
  bucket_91_plus: number;
  fecha_ultima_factura: string | null;
  fecha_ultimo_pago: string | null;
  estado: 'al_dia' | 'pendiente' | 'vencido';
}

/** Fila del resumen mensual / por período (Contabilidad) */
export interface ResumenClientePeriodo {
  cliente_id: string;
  nombre: string;
  razon_social: string;
  /** Remitos impresos con fecha en [desde, hasta] */
  facturado_periodo: number;
  /** Recibos, NC y ajustes a crédito con fecha en [desde, hasta] */
  cobrado_periodo: number;
  /** Saldo del cliente al último día del período (misma lógica que Cuentas Corrientes) */
  saldo_al_corte: number;
}

/** Movimiento unificado para vista detalle (factura desde remito o movimiento de cc_movimientos) */
export interface MovimientoUnificado {
  id: string;
  fecha: string;
  tipo: 'factura' | CCTipoMovimiento;
  numero: string | null;
  vencimiento: string | null;
  debe: number;
  haber: number;
  saldo_acumulado: number;
  estado?: string;
}
