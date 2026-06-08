/**
 * Store IndexedDB para:
 * - Caché de remitos, clientes y productos (lectura offline)
 * - Cola de operaciones pendientes (crear/actualizar/eliminar remitos) que se envían al volver online
 */

const DB_NAME = 'artintex-offline';
const DB_VERSION = 1;
const STORE_CACHE = 'cache';
const STORE_PENDING = 'pending_ops';

export type PendingOp =
  | { action: 'create_remito'; payload: Record<string, unknown>; tempId: string; createdAt: number }
  | { action: 'update_remito'; id: string; payload: Record<string, unknown>; createdAt: number }
  | { action: 'delete_remito'; id: string; createdAt: number }
  | { action: 'registrar_impresion'; remitoId: string; emailUsuario: string; createdAt: number };

export type CacheKey = 'remitos' | 'clientes' | 'productos';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
    req.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_CACHE)) {
        db.createObjectStore(STORE_CACHE, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_PENDING)) {
        const store = db.createObjectStore(STORE_PENDING, { keyPath: 'id', autoIncrement: true });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
  });
  return dbPromise;
}

/** Obtener valor de caché por clave */
export async function getCache<T>(key: CacheKey): Promise<T | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CACHE, 'readonly');
    const req = tx.objectStore(STORE_CACHE).get(key);
    req.onsuccess = () => {
      const row = req.result;
      resolve(row ? (row.value as T) : null);
    };
    req.onerror = () => reject(req.error);
  });
}

/** Guardar valor en caché */
export async function setCache(key: CacheKey, value: unknown): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CACHE, 'readwrite');
    const req = tx.objectStore(STORE_CACHE).put({ key, value });
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

/** Obtener todas las operaciones pendientes ordenadas por fecha */
export async function getPendingOps(): Promise<PendingOp[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PENDING, 'readonly');
    const index = tx.objectStore(STORE_PENDING).index('createdAt');
    const req = index.getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

/** Agregar operación pendiente (id auto-increment) */
export async function addPendingOp(op: Omit<PendingOp, 'createdAt'> & { createdAt?: number }): Promise<number> {
  const db = await openDb();
  const row = { ...op, createdAt: op.createdAt ?? Date.now() };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PENDING, 'readwrite');
    const req = tx.objectStore(STORE_PENDING).add(row);
    req.onsuccess = () => resolve(req.result as number);
    req.onerror = () => reject(req.error);
  });
}

/** Eliminar una operación pendiente por su id (key auto-increment) */
export async function removePendingOp(id: number): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PENDING, 'readwrite');
    const req = tx.objectStore(STORE_PENDING).delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

/** Obtener todas las operaciones con sus ids (para borrarlas después) */
export async function getPendingOpsWithIds(): Promise<{ id: number; op: PendingOp }[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PENDING, 'readonly');
    const store = tx.objectStore(STORE_PENDING);
    const req = store.getAll();
    req.onsuccess = () => {
      const rows = (req.result || []) as (PendingOp & { id: number })[];
      const sorted = rows.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
      resolve(sorted.map((r) => ({ id: r.id, op: { ...r, id: undefined } as PendingOp })));
    };
    req.onerror = () => reject(req.error);
  });
}
