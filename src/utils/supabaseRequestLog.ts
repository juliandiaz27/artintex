/**
 * Registro de requests a Supabase para:
 * - Contar requests por minuto a /auth/v1/token y /rest/v1
 * - Limitar y bloquear si se supera el límite (evitar saturación)
 * - Notificar errores 429/5xx a la UI
 */

const MAX_TS = 200;
const authTimestamps: number[] = [];
const restTimestamps: number[] = [];
/** Importación CSV masiva: no bloquear ni saturar el contador del panel */
let importacionMasivaActiva = false;

/** Límites por minuto: si se superan, no se hace la request y se muestra error */
export const REQUEST_LIMITS = {
  authPerMinute: 10,
  restPerMinute: 120,
};

function addTimestamp(arr: number[]) {
  const now = Date.now();
  arr.push(now);
  if (arr.length > MAX_TS) arr.shift();
}

function getPerMinute(arr: number[]): number {
  const cutoff = Date.now() - 60_000;
  return arr.filter((t) => t >= cutoff).length;
}

export const supabaseRequestLog = {
  /** Activa durante importarActualizarDesdeCsv (evita falsos 120/min) */
  setImportacionMasivaActiva(activa: boolean) {
    importacionMasivaActiva = activa;
    if (activa) supabaseApiError.clearError();
  },

  isImportacionMasivaActiva() {
    return importacionMasivaActiva;
  },

  /** Registrar una request a /auth/v1/token */
  logAuthRequest() {
    addTimestamp(authTimestamps);
  },

  /** Registrar una request a /rest/v1 */
  logRestRequest() {
    addTimestamp(restTimestamps);
  },

  /** Requests por minuto al endpoint de auth token */
  getAuthRequestsPerMinute(): number {
    return getPerMinute(authTimestamps);
  },

  /** Requests por minuto al endpoint rest */
  getRestRequestsPerMinute(): number {
    return getPerMinute(restTimestamps);
  },

  /**
   * Si ya superamos el límite por minuto, bloquear esta request para no saturar.
   * Llamar ANTES de hacer fetch; si devuelve true, no hacer la request.
   */
  shouldBlockRequest(url: string): boolean {
    if (importacionMasivaActiva && url.includes('/rest/v1/productos')) {
      return false;
    }
    if (url.includes('/auth/v1/token')) {
      return getPerMinute(authTimestamps) >= REQUEST_LIMITS.authPerMinute;
    }
    if (url.includes('/rest/v1')) {
      return getPerMinute(restTimestamps) >= REQUEST_LIMITS.restPerMinute;
    }
    return false;
  },

  /** Para debugging en consola: log cada minuto (llamar desde un setInterval si quieres) */
  logStatsToConsole() {
    console.log('[Supabase] Requests/min - auth:', this.getAuthRequestsPerMinute(), 'rest:', this.getRestRequestsPerMinute());
  },
};

/** Errores de API (429, 5xx) para mostrar en UI */
export type ApiErrorPayload = {
  status: number;
  url: string;
  message: string;
};

const listeners = new Set<(err: ApiErrorPayload | null) => void>();
let lastError: ApiErrorPayload | null = null;

export const supabaseApiError = {
  setError(payload: ApiErrorPayload) {
    lastError = payload;
    listeners.forEach((fn) => fn(payload));
  },

  getLastError(): ApiErrorPayload | null {
    return lastError;
  },

  clearError() {
    lastError = null;
    listeners.forEach((fn) => fn(null));
  },

  subscribe(fn: (err: ApiErrorPayload | null) => void): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};
