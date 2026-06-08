import { supabase, isSupabaseConfigured } from '../supabaseClient';
import type { Pedido, PedidoConItems, PedidoInput, PedidoItemInput, EstadoPedido } from '../types/pedido';
import { normalizarTelefono } from '../utils/telefono';

export class PedidosService {
  static async crear(
    pedido: PedidoInput,
    items: PedidoItemInput[]
  ): Promise<{ pedidoId: string }> {
    if (!isSupabaseConfigured) {
      console.info('[demo] Pedido no guardado en DB:', pedido.nombre, items.length, 'ítems');
      return { pedidoId: 'demo-local' };
    }

    const telefonoNorm = normalizarTelefono(pedido.telefono_cliente);

    const pedidoId = crypto.randomUUID();

    const payload = {
      id: pedidoId,
      nombre: pedido.nombre,
      forma_pago: pedido.forma_pago,
      direccion: pedido.direccion || null,
      observaciones: pedido.observaciones || null,
      vendedor: pedido.vendedor || null,
      telefono_cliente: pedido.telefono_cliente || null,
      telefono_norm: telefonoNorm || null,
      total: pedido.total,
      mensaje_whatsapp: pedido.mensaje_whatsapp,
      estado: 'pendiente',
    };

    let { error: pedidoErr } = await supabase.from('pedidos').insert([payload]);

    if (pedidoErr?.message?.includes('telefono_norm')) {
      const { telefono_norm: _omit, ...sinNorm } = payload;
      const retry = await supabase.from('pedidos').insert([sinNorm]);
      pedidoErr = retry.error;
    }

    if (pedidoErr) {
      console.error('Error al guardar pedido:', pedidoErr);
      throw new Error(
        pedidoErr.message.includes('does not exist')
          ? 'Falta ejecutar supabase/TIENDA_SCHEMA.sql en Supabase'
          : `No se pudo guardar el pedido: ${pedidoErr.message}`
      );
    }

    const itemsPayload = items.map((it, i) => ({
      pedido_id: pedidoId,
      producto_id: it.producto_id || null,
      cantidad: it.cantidad,
      detalle: it.detalle,
      precio_unitario: it.precio_unitario,
      subtotal: it.subtotal,
      orden: it.orden ?? i,
    }));

    const { error: itemsErr } = await supabase.from('pedido_items').insert(itemsPayload);
    if (itemsErr) {
      console.error('Error al guardar ítems:', itemsErr);
      throw new Error(`No se pudieron guardar los productos del pedido: ${itemsErr.message}`);
    }

    return { pedidoId };
  }

  static async listarRecientes(limite = 50): Promise<Pedido[]> {
    const { data, error } = await supabase
      .from('pedidos')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limite);

    if (error) throw new Error(error.message);
    return (data || []) as Pedido[];
  }

  static async listarRecientesConItems(limite = 100): Promise<PedidoConItems[]> {
    const { data, error } = await supabase
      .from('pedidos')
      .select(
        'id,created_at,nombre,forma_pago,direccion,observaciones,vendedor,telefono_cliente,total,estado,mensaje_whatsapp,pedido_items(id,cantidad,detalle,precio_unitario,subtotal,orden)'
      )
      .order('created_at', { ascending: false })
      .limit(limite);

    if (error) throw new Error(error.message);

    return (data || []).map((row) => {
      const items = (
        (row as { pedido_items?: { id: string; cantidad: number; detalle: string; precio_unitario: number; subtotal: number; orden?: number }[] })
          .pedido_items || []
      )
        .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0))
        .map((it) => ({
          id: it.id,
          cantidad: it.cantidad,
          detalle: it.detalle,
          precio_unitario: Number(it.precio_unitario),
          subtotal: Number(it.subtotal),
        }));

      const { pedido_items: _items, ...pedido } = row as Record<string, unknown>;
      return { ...(pedido as Pedido), items } as PedidoConItems;
    });
  }

  /** Todos los pedidos (panel: clientes web). Pagina de a 1000. */
  static async listarTodos(): Promise<Pedido[]> {
    const todos: Pedido[] = [];
    let desde = 0;
    const pagina = 1000;

    while (true) {
      const { data, error } = await supabase
        .from('pedidos')
        .select('*')
        .order('created_at', { ascending: false })
        .range(desde, desde + pagina - 1);

      if (error) throw new Error(error.message);
      const fila = (data || []) as Pedido[];
      todos.push(...fila);
      if (fila.length < pagina) break;
      desde += pagina;
      if (desde >= 10000) break;
    }

    return todos;
  }

  static async actualizarEstado(id: string, estado: EstadoPedido): Promise<void> {
    if (!isSupabaseConfigured) return;
    const { error } = await supabase.from('pedidos').update({ estado }).eq('id', id);
    if (error) throw new Error(error.message);
  }

  static async eliminar(id: string): Promise<void> {
    if (!isSupabaseConfigured) return;
    const { error } = await supabase.from('pedidos').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }
}
