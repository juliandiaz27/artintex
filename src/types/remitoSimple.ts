// Tipos para la estructura simplificada de remitos
export interface RemitoSimple {
  id: string;
  numero_comprobante?: string;
  fecha: string;
  nombre: string;
  razon_social: string;
  total: number;
  estado: 'borrador' | 'impreso';
  
  // Campos adicionales para poder reconstruir el presupuesto
  cliente_telefono?: string;
  cliente_direccion?: string;
  cliente_colegio?: string;
  /** Barrio (localidad) */
  cliente_localidad?: string;
  cliente_numero_cliente?: string;
  observaciones?: string;
  items_data?: any; // JSON con los items completos
  
  created_at: string;
  /** Email del usuario que imprimió */
  impreso_por?: string;
  /** Fecha/hora de impresión (ISO string) */
  fecha_impresion?: string;
}

export interface RemitoSimpleInput {
  fecha: string;
  nombre: string;
  razon_social: string;
  total: number;
  estado: 'borrador' | 'impreso';
  
  // Campos opcionales para reconstruir
  cliente_telefono?: string;
  cliente_direccion?: string;
  cliente_colegio?: string;
  cliente_localidad?: string;
  cliente_numero_cliente?: string;
  observaciones?: string;
  items_data?: any;
}
