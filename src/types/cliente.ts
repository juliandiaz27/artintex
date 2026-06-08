export interface Cliente {
  id: string;
  codigo: string | null;
  razon_social: string;
  nombre?: string;
  telefono?: string;
  direccion?: string;
  localidad?: string;
  /** Código días: 1000/1001=lunes, 2000=martes, 3000=miércoles, etc. */
  numero_cliente?: string;
  created_at: string;
}

export interface ClienteInput {
  codigo?: string;
  razon_social: string;
  nombre?: string;
  telefono?: string;
  direccion?: string;
  localidad?: string;
  numero_cliente?: string;
}

export interface ClienteUpdate extends Partial<ClienteInput> {
  id: string;
}
