import type { ClienteWeb } from '../types/clienteWeb';
import type { Pedido } from '../types/pedido';
import { formatearTelefonoDisplay, normalizarTelefono } from '../utils/telefono';
import { PedidosService } from './pedidosService';

function agregarPedido(mapa: Map<string, ClienteWeb>, p: Pedido) {
  const norm = normalizarTelefono(p.telefono_cliente);
  if (!norm) return;

  const existente = mapa.get(norm);
  const total = Number(p.total) || 0;
  const fecha = p.created_at;

  if (!existente) {
    mapa.set(norm, {
      telefono_norm: norm,
      telefono_display: formatearTelefonoDisplay(p.telefono_cliente || norm),
      nombre: p.nombre,
      direccion: p.direccion || undefined,
      cantidad_pedidos: 1,
      total_comprado: total,
      ultimo_pedido: fecha,
    });
    return;
  }

  existente.cantidad_pedidos += 1;
  existente.total_comprado += total;
  if (fecha > existente.ultimo_pedido) {
    existente.ultimo_pedido = fecha;
    existente.nombre = p.nombre;
    if (p.direccion) existente.direccion = p.direccion;
  }
}

export class ClientesWebService {
  static async listar(): Promise<ClienteWeb[]> {
    const pedidos = await PedidosService.listarTodos();
    const mapa = new Map<string, ClienteWeb>();

    for (const p of pedidos) {
      agregarPedido(mapa, p);
    }

    return Array.from(mapa.values()).sort(
      (a, b) => new Date(b.ultimo_pedido).getTime() - new Date(a.ultimo_pedido).getTime()
    );
  }
}
