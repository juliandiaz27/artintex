import { ESTADOS_PEDIDO, type EstadoPedido } from '../types/pedido';

export function etiquetaEstadoPedido(estado: string): string {
  return ESTADOS_PEDIDO.find((e) => e.value === estado)?.label ?? estado;
}

export function claseEstadoPedido(estado: string): string {
  switch (estado) {
    case 'confirmado':
      return 'bg-green-100 text-green-800';
    case 'entregado':
      return 'bg-emerald-100 text-emerald-900';
    case 'cancelado':
      return 'bg-red-100 text-red-800';
    case 'enviado':
      return 'bg-blue-100 text-blue-800';
    default:
      return 'bg-amber-100 text-amber-900';
  }
}

export function esEstadoPedido(valor: string): valor is EstadoPedido {
  return ESTADOS_PEDIDO.some((e) => e.value === valor);
}
