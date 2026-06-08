/**
 * Servicio de Cuentas Corrientes.
 * Facturas = remitos con estado impreso/finalizado (débito).
 * Saldo = suma facturado - suma recibos/NC/ajuste_credito + suma ajuste_debito.
 * Cálculos en frontend a partir de datos de Supabase (remitos + cc_movimientos).
 */

import { supabase } from '../supabaseClient';
import { fechaLocalHoy, masDiasFechaLocal, parseFechaSoloLocal } from '../utils/fechaLocal';
import { ClientesService } from './clientesService';
import type {
  ClienteSaldo,
  CCMovimiento,
  CCMovimientoInput,
  MovimientoUnificado,
  ResumenClientePeriodo,
} from '../types/cuentasCorrientes';
import type { Cliente } from '../types/cliente';

const DIAS_VENCIMIENTO_DEFAULT = 30;

/** Normaliza para comparar nombre/razón social (match remito-cliente) */
function normalizar(s: string): string {
  return (s ?? '').trim().toLowerCase();
}

/**
 * Encuentra el cliente de la base que coincide con nombre/razón del remito (misma lógica que CC).
 */
export async function resolverClienteIdDesdeRemito(
  nombre: string,
  razonSocial: string
): Promise<string | null> {
  const clientes = await ClientesService.obtenerTodos();
  const n = normalizar(nombre);
  const r = normalizar(razonSocial);
  if (!n && !r) return null;
  const found = clientes.find((c) => {
    const cn = normalizar(c.nombre ?? '');
    const cr = normalizar(c.razon_social ?? '');
    return (n && (n === cn || n === cr)) || (r && (r === cn || r === cr));
  });
  return found?.id ?? null;
}

/** Recibos vinculados a remitos (un mapa remito_id → movimiento). */
export async function obtenerRecibosPorRemitoIds(
  remitoIds: string[]
): Promise<Map<string, CCMovimiento>> {
  const map = new Map<string, CCMovimiento>();
  const ids = [...new Set(remitoIds.filter(Boolean))];
  if (ids.length === 0) return map;

  const { data, error } = await supabase
    .from('cc_movimientos')
    .select('*')
    .eq('tipo', 'recibo')
    .in('remito_id', ids);

  if (error) {
    const msg = error.message ?? '';
    if (msg.includes('remito_id') || error.code === '42703') {
      console.warn(
        '[CC] Falta la columna remito_id en cc_movimientos. Ejecutá el ALTER del archivo CUENTAS_CORRIENTES_SCHEMA.sql en Supabase.'
      );
      return map;
    }
    throw new Error(`Error al cargar recibos por remito: ${error.message}`);
  }

  for (const row of data ?? []) {
    const m = row as CCMovimiento;
    if (m.remito_id) map.set(m.remito_id, m);
  }
  return map;
}

export async function eliminarMovimientoCc(movimientoId: string): Promise<void> {
  const { error } = await supabase.from('cc_movimientos').delete().eq('id', movimientoId);
  if (error) throw new Error(`Error al eliminar movimiento: ${error.message}`);
}

/** Remito simplificado desde Supabase para CC */
interface RemitoCC {
  id: string;
  numero_comprobante: string | null;
  fecha_emision: string;
  total: number;
  nombre: string;
  razon_social: string;
  estado: string;
}

/**
 * Obtiene remitos finalizados/impresos desde Supabase para calcular facturación.
 */
async function obtenerRemitosFacturados(): Promise<RemitoCC[]> {
  /* Columnas según tu tabla: fecha, nombre, razon_social (sin cliente_nombre/cliente_razon_social) */
  const { data, error } = await supabase
    .from('remitos')
    .select('id, numero_comprobante, fecha, total, nombre, razon_social, estado')
    .in('estado', ['impreso', 'finalizado']);

  if (error) {
    console.error('Error al obtener remitos para CC:', error);
    throw new Error(`Error al cargar remitos: ${error.message}`);
  }

  const rows = (data ?? []) as Array<Record<string, unknown>>;
  return rows.map((r) => {
    const fechaRaw = (r.fecha_emision ?? r.fecha) ?? '';
    const fechaStr = typeof fechaRaw === 'string' ? fechaRaw : (fechaRaw as Date).toString();
    return {
    id: r.id as string,
    numero_comprobante: (r.numero_comprobante as string) ?? null,
    fecha_emision: fechaStr.split('T')[0],
    total: Number(r.total) ?? 0,
    nombre: normalizar((r.nombre ?? '') as string),
    razon_social: normalizar((r.razon_social ?? r.nombre ?? '') as string),
    estado: (r.estado as string) ?? '',
  };
  });
}

/**
 * Obtiene todos los movimientos de cuenta corriente (recibos, NC, ajustes).
 */
async function obtenerMovimientos(): Promise<CCMovimiento[]> {
  const { data, error } = await supabase
    .from('cc_movimientos')
    .select('*')
    .order('fecha', { ascending: true });

  if (error) {
    console.error('Error al obtener cc_movimientos:', error);
    throw new Error(`Error al cargar movimientos: ${error.message}`);
  }

  return (data ?? []) as CCMovimiento[];
}

/** Normaliza YYYY-MM-DD desde input (evita desfase UTC con toISOString). */
function fechaCorteAString(fechaCorte?: string): string {
  const t = fechaCorte?.trim() ?? '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  return fechaLocalHoy();
}

/**
 * Fecha de corte: solo se consideran movimientos y remitos hasta esta fecha (inclusive).
 * Por defecto hoy (local).
 */
export async function getClientesSaldos(fechaCorte?: string): Promise<ClienteSaldo[]> {
  const corteStr = fechaCorteAString(fechaCorte);
  const hoy = parseFechaSoloLocal(corteStr);

  const [clientes, remitos, movimientos] = await Promise.all([
    ClientesService.obtenerTodos(),
    obtenerRemitosFacturados(),
    obtenerMovimientos(),
  ]);

  const resultados: ClienteSaldo[] = [];
  const movsPorCliente = new Map<string, CCMovimiento[]>();

  for (const m of movimientos) {
    if (m.fecha > corteStr) continue;
    const list = movsPorCliente.get(m.cliente_id) ?? [];
    list.push(m);
    movsPorCliente.set(m.cliente_id, list);
  }

  const remitosHastaCorte = remitos.filter((r) => r.fecha_emision && r.fecha_emision <= corteStr);

  for (const c of clientes) {
    const nombreNorm = normalizar(c.nombre ?? '');
    const razonNorm = normalizar(c.razon_social ?? '');
    const remitosCliente = remitosHastaCorte.filter(
      (r) =>
        r.nombre === nombreNorm ||
        r.nombre === razonNorm ||
        r.razon_social === nombreNorm ||
        r.razon_social === razonNorm
    );

    const movs = movsPorCliente.get(c.id) ?? [];
    const totalFacturado = remitosCliente.reduce((s, r) => s + r.total, 0);
    const totalRecibosNc = movs
      .filter((m) => m.tipo === 'recibo' || m.tipo === 'nota_credito' || m.tipo === 'ajuste_credito')
      .reduce((s, m) => s + Number(m.monto), 0);
    const totalAjusteDeb = movs
      .filter((m) => m.tipo === 'ajuste_debito')
      .reduce((s, m) => s + Number(m.monto), 0);

    const saldo_total = totalFacturado - totalRecibosNc + totalAjusteDeb;

    const remitosOrdenados = [...remitosCliente].sort((a, b) =>
      a.fecha_emision.localeCompare(b.fecha_emision)
    );
    const ultimaFactura =
      remitosOrdenados.length > 0
        ? remitosOrdenados[remitosOrdenados.length - 1].fecha_emision
        : null;
    const ultimoPago =
      movs.filter((m) => m.tipo === 'recibo').length > 0
        ? movs
            .filter((m) => m.tipo === 'recibo')
            .sort((a, b) => b.fecha.localeCompare(a.fecha))[0]?.fecha
        : null;

    const vencimientoDefault = (fechaEmision: string) => {
      const d = parseFechaSoloLocal(fechaEmision);
      d.setDate(d.getDate() + DIAS_VENCIMIENTO_DEFAULT);
      return d;
    };
    let saldo_vencido = 0;
    let bucket_0_30 = 0,
      bucket_31_60 = 0,
      bucket_61_90 = 0,
      bucket_91_plus = 0;

    if (saldo_total > 0 && remitosCliente.length > 0) {
      const remitosConVenc = remitosCliente.map((r) => ({
        ...r,
        venc: vencimientoDefault(r.fecha_emision),
      }));
      for (const r of remitosConVenc) {
        if (r.venc < hoy) saldo_vencido += r.total;
        const dias = Math.floor((hoy.getTime() - r.venc.getTime()) / (24 * 60 * 60 * 1000));
        if (dias <= 0) bucket_0_30 += r.total;
        else if (dias <= 30) bucket_31_60 += r.total;
        else if (dias <= 60) bucket_61_90 += r.total;
        else bucket_91_plus += r.total;
      }
    }

    const saldo_corriente = saldo_total - saldo_vencido;

    let estado: ClienteSaldo['estado'] = 'al_dia';
    if (saldo_total > 0) {
      estado = saldo_vencido > 0 ? 'vencido' : 'pendiente';
    }

    resultados.push({
      cliente_id: c.id,
      nombre: c.nombre ?? '',
      razon_social: c.razon_social ?? '',
      saldo_total,
      saldo_vencido,
      saldo_corriente,
      bucket_0_30,
      bucket_31_60,
      bucket_61_90,
      bucket_91_plus,
      fecha_ultima_factura: ultimaFactura,
      fecha_ultimo_pago: ultimoPago ?? null,
      estado,
    });
  }

  return resultados.sort((a, b) => (b.saldo_total > 0 ? 1 : 0) - (a.saldo_total > 0 ? 1 : 0));
}

function remitoCoincideCliente(c: Cliente, r: RemitoCC): boolean {
  const nombreNorm = normalizar(c.nombre ?? '');
  const razonNorm = normalizar(c.razon_social ?? '');
  return (
    r.nombre === nombreNorm ||
    r.nombre === razonNorm ||
    r.razon_social === nombreNorm ||
    r.razon_social === razonNorm
  );
}

/**
 * Resumen por rango de fechas: facturado y cobrado dentro del período, saldo al corte (hasta).
 * Una sola lectura a remitos/movimientos/clientes.
 */
export async function getResumenPeriodo(
  desde: string,
  hasta: string
): Promise<{
  filas: ResumenClientePeriodo[];
  totales: { facturado: number; cobrado: number; saldoDeudores: number };
}> {
  const desdeStr = fechaCorteAString(desde);
  const hastaStr = fechaCorteAString(hasta);
  if (desdeStr > hastaStr) {
    throw new Error('La fecha desde no puede ser posterior a la fecha hasta.');
  }

  const [clientes, remitos, movimientos] = await Promise.all([
    ClientesService.obtenerTodos(),
    obtenerRemitosFacturados(),
    obtenerMovimientos(),
  ]);

  const movsPorClienteHasta = new Map<string, CCMovimiento[]>();
  for (const m of movimientos) {
    if (m.fecha > hastaStr) continue;
    const list = movsPorClienteHasta.get(m.cliente_id) ?? [];
    list.push(m);
    movsPorClienteHasta.set(m.cliente_id, list);
  }

  const remitosHasta = remitos.filter((r) => r.fecha_emision && r.fecha_emision <= hastaStr);

  const filas: ResumenClientePeriodo[] = [];

  for (const c of clientes) {
    const remitosClienteHasta = remitosHasta.filter((r) => remitoCoincideCliente(c, r));
    const movsHasta = movsPorClienteHasta.get(c.id) ?? [];

    const totalFacturado = remitosClienteHasta.reduce((s, r) => s + r.total, 0);
    const totalRecibosNc = movsHasta
      .filter((m) => m.tipo === 'recibo' || m.tipo === 'nota_credito' || m.tipo === 'ajuste_credito')
      .reduce((s, m) => s + Number(m.monto), 0);
    const totalAjusteDeb = movsHasta
      .filter((m) => m.tipo === 'ajuste_debito')
      .reduce((s, m) => s + Number(m.monto), 0);
    const saldo_al_corte = totalFacturado - totalRecibosNc + totalAjusteDeb;

    const facturado_periodo = remitosClienteHasta
      .filter((r) => r.fecha_emision >= desdeStr && r.fecha_emision <= hastaStr)
      .reduce((s, r) => s + r.total, 0);

    const cobrado_periodo = movsHasta
      .filter((m) => m.fecha >= desdeStr && m.fecha <= hastaStr)
      .filter(
        (m) => m.tipo === 'recibo' || m.tipo === 'nota_credito' || m.tipo === 'ajuste_credito'
      )
      .reduce((s, m) => s + Number(m.monto), 0);

    if (facturado_periodo === 0 && cobrado_periodo === 0 && saldo_al_corte === 0) continue;

    filas.push({
      cliente_id: c.id,
      nombre: c.nombre ?? '',
      razon_social: c.razon_social ?? '',
      facturado_periodo,
      cobrado_periodo,
      saldo_al_corte,
    });
  }

  filas.sort(
    (a, b) =>
      b.facturado_periodo - a.facturado_periodo ||
      b.saldo_al_corte - a.saldo_al_corte ||
      (a.razon_social || a.nombre).localeCompare(b.razon_social || b.nombre)
  );

  return {
    filas,
    totales: {
      facturado: filas.reduce((s, f) => s + f.facturado_periodo, 0),
      cobrado: filas.reduce((s, f) => s + f.cobrado_periodo, 0),
      saldoDeudores: filas.reduce((s, f) => s + (f.saldo_al_corte > 0 ? f.saldo_al_corte : 0), 0),
    },
  };
}

/**
 * Movimientos unificados para un cliente (facturas desde remitos + recibos/NC/ajustes).
 * @param fechaCorte Inclusive: solo movimientos hasta esta fecha.
 * @param fechaDesde Opcional inclusive: si se indica, solo se listan filas en [desde, corte];
 *   el saldo acumulado arranca con el saldo previo a `fechaDesde`.
 */
export async function getMovimientosCliente(
  clienteId: string,
  fechaCorte?: string,
  fechaDesde?: string | null
): Promise<MovimientoUnificado[]> {
  const corteStr = fechaCorteAString(fechaCorte);
  const desdeStr =
    fechaDesde && /^\d{4}-\d{2}-\d{2}$/.test(fechaDesde.trim()) ? fechaDesde.trim() : null;

  const [clientes, remitos, movimientos] = await Promise.all([
    ClientesService.obtenerTodos(),
    obtenerRemitosFacturados(),
    obtenerMovimientos(),
  ]);

  const cliente = clientes.find((c) => c.id === clienteId);
  if (!cliente) return [];

  const nombreNorm = normalizar(cliente.nombre ?? '');
  const razonNorm = normalizar(cliente.razon_social ?? '');
  const remitosCliente = remitos.filter(
    (r) =>
      (r.nombre && (r.nombre === nombreNorm || r.nombre === razonNorm)) ||
      (r.razon_social && (r.razon_social === nombreNorm || r.razon_social === razonNorm))
  ).filter((r) => r.fecha_emision && r.fecha_emision <= corteStr);

  const movs = (movimientos.filter((m) => m.cliente_id === clienteId && m.fecha <= corteStr)) as CCMovimiento[];

  const lineas: Array<{ id: string; fecha: string; tipo: string; numero: string | null; venc: string | null; debe: number; haber: number }> = [];

  for (const r of remitosCliente) {
    lineas.push({
      id: r.id,
      fecha: r.fecha_emision,
      tipo: 'factura',
      numero: r.numero_comprobante,
      venc: masDiasFechaLocal(r.fecha_emision, DIAS_VENCIMIENTO_DEFAULT),
      debe: r.total,
      haber: 0,
    });
  }
  for (const m of movs) {
    const haber =
      m.tipo === 'recibo' || m.tipo === 'nota_credito' || m.tipo === 'ajuste_credito'
        ? Number(m.monto)
        : 0;
    const debe = m.tipo === 'ajuste_debito' ? Number(m.monto) : 0;
    lineas.push({
      id: m.id,
      fecha: m.fecha,
      tipo: m.tipo,
      numero: m.numero,
      venc: null,
      debe,
      haber,
    });
  }

  lineas.sort((a, b) => a.fecha.localeCompare(b.fecha));

  let saldoInicial = 0;
  let visibles = lineas;
  if (desdeStr) {
    for (const l of lineas) {
      if (l.fecha < desdeStr) saldoInicial += l.debe - l.haber;
    }
    visibles = lineas.filter((l) => l.fecha >= desdeStr && l.fecha <= corteStr);
  }

  let saldoAcum = saldoInicial;
  return visibles.map((l) => {
    saldoAcum += l.debe - l.haber;
    return {
      id: l.id,
      fecha: l.fecha,
      tipo: l.tipo as MovimientoUnificado['tipo'],
      numero: l.numero,
      vencimiento: l.venc,
      debe: l.debe,
      haber: l.haber,
      saldo_acumulado: saldoAcum,
    };
  });
}

/**
 * Crear un movimiento (recibo, NC o ajuste).
 */
export async function crearMovimiento(input: CCMovimientoInput): Promise<CCMovimiento> {
  const { data, error } = await supabase
    .from('cc_movimientos')
    .insert([
      {
        cliente_id: input.cliente_id,
        tipo: input.tipo,
        numero: input.numero ?? null,
        fecha: input.fecha,
        monto: Math.abs(input.monto),
        observaciones: input.observaciones ?? null,
        ...(input.remito_id ? { remito_id: input.remito_id } : {}),
      },
    ])
    .select()
    .single();

  if (error) {
    console.error('Error al crear movimiento CC:', error);
    throw new Error(`Error al crear movimiento: ${error.message}`);
  }

  return data as CCMovimiento;
}
