export interface Producto {
  id: string;
  detalle: string;
  marca?: string;
  precio: number;
  created_at: string;
  categoria?: string;
  imagen_url?: string;
  activo?: boolean;
  stock?: number | null;
  slug?: string;
  sku?: string;
  descripcion?: string;
  home_nuevos?: boolean;
  home_mas_vendido?: boolean;
  home_orden?: number | null;
}

/** Campos mínimos legacy (import CSV, etc.) */
export interface ProductoInput {
  detalle: string;
  marca?: string;
  precio: number;
}

/** Formulario completo del editor admin */
export interface ProductoFormData {
  detalle: string;
  marca?: string;
  precio: number;
  descripcion?: string;
  categoria?: string;
  stock?: number | null;
  activo?: boolean;
  slug?: string;
  sku?: string;
  imagen_url?: string;
  home_nuevos?: boolean;
  home_mas_vendido?: boolean;
  home_orden?: number | null;
}

export interface ProductoUpdate extends Partial<ProductoFormData> {
  id: string;
}

export type ProductoOrdenCampo =
  | 'detalle'
  | 'precio'
  | 'created_at'
  | 'stock'
  | 'marca'
  | 'slug'
  | 'sku'
  | 'categoria';

export interface ProductoOrden {
  campo: ProductoOrdenCampo;
  asc: boolean;
}
