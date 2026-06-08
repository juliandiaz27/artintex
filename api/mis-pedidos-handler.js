/**
 * Consulta pedidos web por teléfono (sin login). Requiere SUPABASE_SERVICE_ROLE_KEY.
 */

import { checkRateLimit, clientIpFromRequest } from './rate-limit.mjs';

function getSupabaseConfig() {
  return {
    url: process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '',
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  };
}

export function normalizarTelefono(raw) {
  if (!raw) return '';
  let d = String(raw).replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0') && d.length > 10) d = d.replace(/^0+/, '');
  return d;
}

/**
 * @param {{ telefono: string; clientIp?: string }} opts
 */
export async function misPedidosHandler({ telefono, clientIp = 'unknown' }) {
  const rate = checkRateLimit(`mis-pedidos:${clientIp}`, { max: 15, windowMs: 60_000 });
  if (!rate.ok) {
    return {
      statusCode: 429,
      body: {
        error: `Demasiados intentos. Probá de nuevo en ${rate.retryAfterSec} segundos.`,
      },
    };
  }

  const config = getSupabaseConfig();
  if (!config.url || !config.serviceRoleKey) {
    return { statusCode: 500, body: { error: 'Configuración del servidor incompleta' } };
  }

  const norm = normalizarTelefono(telefono);
  if (norm.length < 10 || norm.length > 15) {
    return { statusCode: 400, body: { error: 'Ingresá un teléfono válido (con código de área).' } };
  }

  const { createClient } = await import('@supabase/supabase-js');
  const admin = createClient(config.url, config.serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  let query = admin
    .from('pedidos')
    .select(
      'id,created_at,nombre,forma_pago,direccion,observaciones,vendedor,telefono_cliente,total,estado,pedido_items(id,cantidad,detalle,precio_unitario,subtotal,orden)'
    )
    .order('created_at', { ascending: false })
    .limit(30);

  const { data, error } = await query.eq('telefono_norm', norm);

  if (error && /telefono_norm|column/i.test(error.message)) {
    const fallback = await admin
      .from('pedidos')
      .select(
        'id,created_at,nombre,forma_pago,direccion,observaciones,vendedor,telefono_cliente,total,estado,pedido_items(id,cantidad,detalle,precio_unitario,subtotal,orden)'
      )
      .order('created_at', { ascending: false })
      .limit(500);

    if (fallback.error) {
      return { statusCode: 500, body: { error: fallback.error.message } };
    }

    const pedidos = (fallback.data || []).filter(
      (p) => normalizarTelefono(p.telefono_cliente) === norm
    );
    return { statusCode: 200, body: { pedidos: mapPedidos(pedidos).slice(0, 30) } };
  }

  if (error) {
    return { statusCode: 500, body: { error: error.message } };
  }

  return { statusCode: 200, body: { pedidos: mapPedidos(data || []) } };
}

function mapPedidos(rows) {
  return rows.map((p) => ({
    id: p.id,
    created_at: p.created_at,
    nombre: p.nombre,
    forma_pago: p.forma_pago,
    direccion: p.direccion,
    observaciones: p.observaciones,
    vendedor: p.vendedor,
    telefono_cliente: p.telefono_cliente,
    total: Number(p.total),
    estado: p.estado,
    items: (p.pedido_items || [])
      .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0))
      .map((it) => ({
        id: it.id,
        cantidad: it.cantidad,
        detalle: it.detalle,
        precio_unitario: Number(it.precio_unitario),
        subtotal: Number(it.subtotal),
      })),
  }));
}
