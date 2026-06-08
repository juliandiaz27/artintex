/**
 * Servicio de remitos con soporte offline:
 * - Con internet: usa Supabase y actualiza la caché local.
 * - Sin internet: lee de caché y encola crear/actualizar/eliminar para sincronizar al volver.
 */

import { RemitosSimpleService } from './remitosSimpleService';
import type { RemitoSimple, RemitoSimpleInput } from '../types/remitoSimple';
import {
  getCache,
  setCache,
  addPendingOp,
  getPendingOpsWithIds,
  removePendingOp,
  type PendingOp,
} from '../utils/offlineStore';

const CACHE_KEY_REMITOS = 'remitos' as const;

function isOnline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine;
}

/** Genera un ID temporal para remitos creados offline */
export function generateTempId(): string {
  return `temp_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
}

/** Evento que se dispara cuando un remito creado offline recibe su id real tras sincronizar */
export const OFFLINE_SYNC_REMITO_CREATED = 'offline-sync-remito-created';

function emitRemitoCreated(tempId: string, realId: string): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OFFLINE_SYNC_REMITO_CREATED, { detail: { tempId, realId } }));
  }
}

/**
 * Obtener todos los remitos. Con internet: desde Supabase y se actualiza la caché. Sin internet: desde caché.
 */
export async function obtenerTodos(): Promise<RemitoSimple[]> {
  if (isOnline()) {
    try {
      const data = await RemitosSimpleService.obtenerTodos();
      await setCache(CACHE_KEY_REMITOS, data);
      return data;
    } catch (e) {
      const cached = await getCache<RemitoSimple[]>(CACHE_KEY_REMITOS);
      if (cached?.length) return cached;
      throw e;
    }
  }
  const cached = await getCache<RemitoSimple[]>(CACHE_KEY_REMITOS);
  return cached ?? [];
}

/**
 * Obtener un remito por ID. Con internet: desde Supabase. Sin internet: desde caché (incluye los creados offline con tempId).
 */
export async function obtenerPorId(id: string): Promise<RemitoSimple | null> {
  if (isOnline()) {
    try {
      const data = await RemitosSimpleService.obtenerPorId(id);
      if (data) await mergeRemitoIntoCache(data);
      return data;
    } catch {
      const list = await getCache<RemitoSimple[]>(CACHE_KEY_REMITOS);
      return list?.find((r) => r.id === id) ?? null;
    }
  }
  const list = await getCache<RemitoSimple[]>(CACHE_KEY_REMITOS);
  return list?.find((r) => r.id === id) ?? null;
}

/** Reemplaza o agrega un remito en la caché local */
async function mergeRemitoIntoCache(remito: RemitoSimple): Promise<void> {
  const list = (await getCache<RemitoSimple[]>(CACHE_KEY_REMITOS)) ?? [];
  const idx = list.findIndex((r) => r.id === remito.id);
  if (idx >= 0) list[idx] = remito;
  else list.unshift(remito);
  await setCache(CACHE_KEY_REMITOS, list);
}

/**
 * Crear remito. Con internet: en Supabase y caché. Sin internet: se encola y se agrega a caché con tempId.
 */
export async function crear(remitoData: RemitoSimpleInput): Promise<RemitoSimple> {
  if (isOnline()) {
    const created = await RemitosSimpleService.crear(remitoData);
    await mergeRemitoIntoCache(created);
    return created;
  }
  const tempId = generateTempId();
  const created_at = new Date().toISOString();
  const remitoLocal: RemitoSimple = {
    id: tempId,
    numero_comprobante: undefined,
    fecha: remitoData.fecha,
    nombre: remitoData.nombre,
    razon_social: remitoData.razon_social,
    total: remitoData.total,
    estado: remitoData.estado,
    cliente_telefono: remitoData.cliente_telefono,
    cliente_direccion: remitoData.cliente_direccion,
    cliente_colegio: remitoData.cliente_colegio,
    cliente_localidad: remitoData.cliente_localidad,
    cliente_numero_cliente: remitoData.cliente_numero_cliente,
    observaciones: remitoData.observaciones,
    items_data: remitoData.items_data,
    created_at,
  };
  await addPendingOp({
    action: 'create_remito',
    payload: remitoData as unknown as Record<string, unknown>,
    tempId,
    createdAt: Date.now(),
  });
  const list = (await getCache<RemitoSimple[]>(CACHE_KEY_REMITOS)) ?? [];
  list.unshift(remitoLocal);
  await setCache(CACHE_KEY_REMITOS, list);
  return remitoLocal;
}

/**
 * Actualizar remito. Con internet: en Supabase y caché. Sin internet: se encola y se actualiza la caché.
 */
export async function actualizar(id: string, remitoData: Partial<RemitoSimpleInput>): Promise<RemitoSimple> {
  if (isOnline()) {
    const updated = await RemitosSimpleService.actualizar(id, remitoData);
    await mergeRemitoIntoCache(updated);
    return updated;
  }
  await addPendingOp({
    action: 'update_remito',
    id,
    payload: remitoData as Record<string, unknown>,
    createdAt: Date.now(),
  });
  const list = (await getCache<RemitoSimple[]>(CACHE_KEY_REMITOS)) ?? [];
  const idx = list.findIndex((r) => r.id === id);
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...remitoData };
    await setCache(CACHE_KEY_REMITOS, list);
    return list[idx];
  }
  return { id, fecha: '', nombre: '', razon_social: '', total: 0, estado: 'borrador', created_at: '' };
}

/**
 * Eliminar remito. Con internet: en Supabase y se quita de caché. Sin internet: se encola y se quita de caché.
 */
export async function eliminar(id: string): Promise<void> {
  if (isOnline()) {
    await RemitosSimpleService.eliminar(id);
    const list = (await getCache<RemitoSimple[]>(CACHE_KEY_REMITOS)) ?? [];
    await setCache(CACHE_KEY_REMITOS, list.filter((r) => r.id !== id));
    return;
  }
  await addPendingOp({ action: 'delete_remito', id, createdAt: Date.now() });
  const list = (await getCache<RemitoSimple[]>(CACHE_KEY_REMITOS)) ?? [];
  await setCache(CACHE_KEY_REMITOS, list.filter((r) => r.id !== id));
}

/**
 * Registrar impresión. Con internet: en Supabase. Sin internet: se encola.
 */
export async function registrarImpresion(remitoId: string, emailUsuario: string): Promise<void> {
  if (isOnline()) {
    await RemitosSimpleService.registrarImpresion(remitoId, emailUsuario);
    const updated = await RemitosSimpleService.obtenerPorId(remitoId);
    if (updated) await mergeRemitoIntoCache(updated);
    return;
  }
  await addPendingOp({
    action: 'registrar_impresion',
    remitoId,
    emailUsuario,
    createdAt: Date.now(),
  });
  const list = (await getCache<RemitoSimple[]>(CACHE_KEY_REMITOS)) ?? [];
  const idx = list.findIndex((r) => r.id === remitoId);
  if (idx >= 0) {
    list[idx] = {
      ...list[idx],
      impreso_por: emailUsuario,
      fecha_impresion: new Date().toISOString(),
      estado: 'impreso',
    };
    await setCache(CACHE_KEY_REMITOS, list);
  }
}

/**
 * Procesa la cola de operaciones pendientes (llamar cuando vuelve la conexión).
 * Devuelve la cantidad de operaciones procesadas y si hubo error en alguna.
 */
export async function syncPendingOps(): Promise<{ processed: number; errors: number }> {
  if (!isOnline()) return { processed: 0, errors: 0 };
  const rows = await getPendingOpsWithIds();
  let processed = 0;
  let errors = 0;
  for (const { id: rowId, op } of rows) {
    try {
      const result = await processOneOp(op);
      await removePendingOp(rowId);
      processed++;
      if (op.action === 'create_remito' && result?.realId) {
        emitRemitoCreated(op.tempId, result.realId);
      }
    } catch (e) {
      console.error('[offlineRemitos] Error sincronizando operación:', op, e);
      errors++;
    }
  }
  if (processed > 0) {
    try {
      const fresh = await RemitosSimpleService.obtenerTodos();
      await setCache(CACHE_KEY_REMITOS, fresh);
    } catch {
      // caché puede quedar desactualizada hasta la próxima carga
    }
  }
  return { processed, errors };
}

async function processOneOp(op: PendingOp): Promise<{ realId?: string } | void> {
  switch (op.action) {
    case 'create_remito': {
      const created = await RemitosSimpleService.crear(op.payload as RemitoSimpleInput);
      return { realId: created.id };
    }
    case 'update_remito':
      await RemitosSimpleService.actualizar(op.id, op.payload as Partial<RemitoSimpleInput>);
      break;
    case 'delete_remito':
      await RemitosSimpleService.eliminar(op.id);
      break;
    case 'registrar_impresion':
      await RemitosSimpleService.registrarImpresion(op.remitoId, op.emailUsuario);
      break;
  }
}

/** Cantidad de operaciones pendientes de sincronizar */
export async function getPendingCount(): Promise<number> {
  const rows = await getPendingOpsWithIds();
  return rows.length;
}
