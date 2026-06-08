export interface ClienteWeb {
  telefono_norm: string;
  telefono_display: string;
  nombre: string;
  direccion?: string;
  cantidad_pedidos: number;
  total_comprado: number;
  ultimo_pedido: string;
}

export interface PedidoConItems {
  id: string;
  created_at: string;
  nombre: string;
  forma_pago: string;
  direccion?: string | null;
  observaciones?: string | null;
  vendedor?: string | null;
  telefono_cliente?: string | null;
  total: number;
  estado: string;
  items: {
    id: string;
    cantidad: number;
    detalle: string;
    precio_unitario: number;
    subtotal: number;
  }[];
}
