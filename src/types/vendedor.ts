export interface Vendedor {
  id: string;
  slug: string;
  nombre: string;
  telefono_whatsapp: string;
  activo: boolean;
  orden: number;
  created_at: string;
}

export interface VendedorInput {
  slug: string;
  nombre: string;
  telefono_whatsapp: string;
  activo?: boolean;
  orden?: number;
}

export interface VendedorUpdate {
  id: string;
  slug?: string;
  nombre?: string;
  telefono_whatsapp?: string;
  activo?: boolean;
  orden?: number;
}
