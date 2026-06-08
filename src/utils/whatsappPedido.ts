import { formatPrecio } from './format';

export interface LineaPedidoWhatsApp {
  cantidad: number;
  detalle: string;
  precioUnitario: number;
}

export interface DatosPedidoWhatsApp {
  lineas: LineaPedidoWhatsApp[];
  total: number;
  nombre: string;
  formaPago: string;
  direccion?: string;
  observaciones?: string;
  vendedor?: string;
  telefono?: string;
}

export function armarMensajePedido(d: DatosPedidoWhatsApp): string {
  const productos = d.lineas
    .map(
      (l) =>
        `${l.cantidad}x ${l.detalle} - ${formatPrecio(l.precioUnitario * l.cantidad)}`
    )
    .join('\n');

  const datos = [
    `• Nombre: ${d.nombre}`,
    `• Forma de pago: ${d.formaPago}`,
    d.direccion ? `• Dirección: ${d.direccion}` : null,
    d.observaciones ? `• Observaciones: ${d.observaciones}` : null,
    d.vendedor ? `• Vendedor: ${d.vendedor}` : null,
    d.telefono ? `• Teléfono: ${d.telefono}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  return `Hola!
Quiero confirmar este pedido:

PRODUCTOS
${productos}

TOTAL: ${formatPrecio(d.total)}

DATOS
${datos}

Quedo atento a la confirmación.`;
}

export function urlWhatsApp(numeroSinPlus: string, mensaje: string): string {
  const num = numeroSinPlus.replace(/\D/g, '');
  return `https://wa.me/${num}?text=${encodeURIComponent(mensaje)}`;
}
