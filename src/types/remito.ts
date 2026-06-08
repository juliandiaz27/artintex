export interface RemitoItem {
  id?: string;
  codigo?: string;
  detalle: string;
  cantidad: number;
  precio: number;
  descuento: number; // porcentaje
  total: number;
}

export interface DatosCliente {
  nombre: string;
  colegio?: string;
  telefono?: string;
  direccion?: string;
  carro?: string;
  razon_social?: string;
  numero_cliente?: string;
}

export interface Remito {
  id: string;
  numero_comprobante?: string;
  fecha_emision: string;
  codigo_documento: string;
  tipo_documento: string;
  condicion_venta: string;
  
  // Datos del cliente
  cliente_nombre: string;
  cliente_colegio?: string;
  cliente_telefono?: string;
  cliente_direccion?: string;
  cliente_carro?: string;
  /** Razón social (ej. Colegio Mariano Moreno) para línea "Cliente:" */
  cliente_razon_social?: string;
  /** Barrio (localidad del cliente) */
  cliente_localidad?: string;
  /** Código días: 1000=lunes, 2000=martes, etc. */
  cliente_numero_cliente?: string;

  /** Quién armó el pedido (encabezado remito) */
  armado_por?: string;
  /** Cantidad de bultos (encabezado remito) */
  cantidad_bultos?: string | number;

  // Totales
  subtotal: number;
  descuento_total: number;
  total: number;
  
  // Observaciones
  observaciones?: string;
  
  // Items del remito (JSON)
  items: RemitoItem[];
  
  // Metadatos
  created_at: string;
  updated_at?: string;
  estado: 'borrador' | 'finalizado' | 'anulado';

  /** Email del usuario que imprimió (trazabilidad) */
  impreso_por?: string;
  /** Fecha/hora de impresión */
  fecha_impresion?: string;
}

export interface RemitoInput {
  fecha_emision: string;
  codigo_documento: string;
  tipo_documento: string;
  condicion_venta: string;
  
  cliente_nombre: string;
  cliente_colegio?: string;
  cliente_telefono?: string;
  cliente_direccion?: string;
  cliente_carro?: string;
  cliente_razon_social?: string;
  cliente_localidad?: string;
  cliente_numero_cliente?: string;
  armado_por?: string;
  cantidad_bultos?: string | number;

  subtotal: number;
  descuento_total: number;
  total: number;
  
  observaciones?: string;
  items: RemitoItem[];
  estado: 'borrador' | 'finalizado';
}

export interface RemitoUpdate extends Partial<RemitoInput> {
  id: string;
}
