export type EstadoPedido = 'pendiente' | 'confirmado' | 'enviado' | 'entregado' | 'cancelado';

export const ESTADOS_PEDIDO: { value: EstadoPedido; label: string }[] = [
  { value: 'pendiente', label: 'Pendiente' },
  { value: 'confirmado', label: 'Confirmado / Pagado' },
  { value: 'enviado', label: 'Enviado' },
  { value: 'entregado', label: 'Entregado / Retirado' },
  { value: 'cancelado', label: 'Cancelado' },
];

export interface PedidoInput {
  nombre: string;
  forma_pago: string;
  direccion?: string;
  observaciones?: string;
  vendedor?: string;
  telefono_cliente?: string;
  total: number;
  mensaje_whatsapp: string;
}

export interface PedidoItemInput {
  producto_id?: string;
  cantidad: number;
  detalle: string;
  precio_unitario: number;
  subtotal: number;
  orden?: number;
}

export interface Pedido extends PedidoInput {
  id: string;
  created_at: string;
  estado: EstadoPedido;
}

export interface PedidoItem {
  id: string;
  cantidad: number;
  detalle: string;
  precio_unitario: number;
  subtotal: number;
}

export interface PedidoConItems extends Pedido {
  items: PedidoItem[];
}
