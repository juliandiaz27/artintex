import { createClient } from '@supabase/supabase-js';
import { supabaseRequestLog, supabaseApiError } from './utils/supabaseRequestLog';

/** URL del proyecto — definila en .env.local como VITE_SUPABASE_URL */
const supabaseUrl =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ||
  '';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

/** false = modo demo (diseño y carrito; productos de ejemplo) */
export const isSupabaseConfigured = supabaseAnonKey.length > 0;

/**
 * Proxy para evitar CORS en producción.
 * En local usamos conexión directa (más rápida); el proxy suele tardar varios segundos.
 * Forzá proxy en dev con VITE_USE_SUPABASE_PROXY=true en .env.local
 */
const USE_PROXY =
  typeof window !== 'undefined' &&
  (import.meta.env.PROD || import.meta.env.VITE_USE_SUPABASE_PROXY === 'true');

function getProxyUrl(pathWithSearch: string): string {
  return `${window.location.origin}/api/supabase-proxy`;
}

const PROXY_TIMEOUT_MS = 8_000;

async function fetchWithTimeout(url: string, init?: RequestInit, ms = PROXY_TIMEOUT_MS): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

function directSupabaseFetch(url: string, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers);
  headers.set('apikey', supabaseAnonKey);
  if (!headers.has('Authorization')) headers.set('Authorization', `Bearer ${supabaseAnonKey}`);
  return fetch(url, { ...init, headers });
}

/** Custom fetch: en prod con proxy evita CORS; límite req/min y captura 429/5xx */
const customFetch: typeof fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);

  if (supabaseRequestLog.shouldBlockRequest(url)) {
    const isAuth = url.includes('/auth/v1/token');
    const perMin = isAuth ? supabaseRequestLog.getAuthRequestsPerMinute() : supabaseRequestLog.getRestRequestsPerMinute();
    if (import.meta.env.DEV) {
      console.warn('[Supabase] Límite de requests/min alcanzado. No se envía la request.', { url: url.slice(0, 60), perMin });
    }
    supabaseApiError.setError({
      status: 429,
      url,
      message: `Demasiadas solicitudes (${perMin}/min). Espera un minuto e intenta de nuevo.`,
    });
    return new Response(JSON.stringify({ error: 'rate_limit', message: 'Too many requests' }), {
      status: 429,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (url.includes('/auth/v1/token')) supabaseRequestLog.logAuthRequest();
  if (url.includes('/rest/v1')) supabaseRequestLog.logRestRequest();

  let targetUrl = url;
  let targetInit = init;

  let usedProxy = false;
  if (USE_PROXY && url.startsWith(supabaseUrl)) {
    const pathWithSearch = url.slice(supabaseUrl.length) || '/';
    const headers = new Headers(init?.headers);
    headers.set('X-Supabase-Proxy-Path', pathWithSearch);
    headers.delete('apikey');
    targetUrl = getProxyUrl(pathWithSearch);
    targetInit = { ...init, headers };
    usedProxy = true;
  }

  let response: Response;
  try {
    response = usedProxy
      ? await fetchWithTimeout(targetUrl, targetInit)
      : await fetch(targetUrl, targetInit);
  } catch (err) {
    if (usedProxy && isSupabaseConfigured) {
      if (import.meta.env.DEV) {
        console.warn('[Supabase] Proxy no respondió; intento directo.', err);
      }
      response = await directSupabaseFetch(url, init);
    } else {
      throw err;
    }
  }

  if (usedProxy && (response.status >= 500 && response.status < 600)) {
    response = await directSupabaseFetch(url, init);
  }

  if (response.status === 429 || response.status >= 500) {
    supabaseApiError.setError({
      status: response.status,
      url,
      message:
        response.status === 429
          ? 'Demasiadas solicitudes. Espera un momento e intenta de nuevo.'
          : `Error del servidor (${response.status}). Intenta más tarde.`,
    });
  }

  return response;
};

export const supabase = createClient(
  supabaseUrl,
  isSupabaseConfigured ? supabaseAnonKey : 'demo-local-preview-only',
  { global: { fetch: customFetch } }
);

// Herramientas de diagnóstico (dev y prod) para consola del navegador
if (typeof window !== 'undefined') {
  const w = window as unknown as {
    __SUPABASE_REQUESTS_PER_MIN__?: () => { auth: number; rest: number };
    __SUPABASE_TEST__?: () => Promise<string>;
  };
  if (import.meta.env.DEV) {
    w.__SUPABASE_REQUESTS_PER_MIN__ = () => ({
      auth: supabaseRequestLog.getAuthRequestsPerMinute(),
      rest: supabaseRequestLog.getRestRequestsPerMinute(),
    });
  }
  /** Prueba de conexión a Supabase. En consola: __SUPABASE_TEST__() */
  w.__SUPABASE_TEST__ = async () => {
    const path = '/rest/v1/';
    const url = USE_PROXY
      ? `${window.location.origin}/api/supabase-proxy`
      : `${supabaseUrl}/rest/v1/`;
    const headers: HeadersInit = USE_PROXY
      ? { 'X-Supabase-Proxy-Path': path }
      : { apikey: supabaseAnonKey, Authorization: `Bearer ${supabaseAnonKey}` };
    try {
      const r = await Promise.race([
        fetch(url, { headers }),
        new Promise<Response>((_, rej) => setTimeout(() => rej(new Error('Timeout')), 10000)),
      ]);
      if (r.status === 200 || r.status === 406) return 'OK (API responde)';
      return `Error: status ${r.status}`;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg === 'Timeout') return 'Timeout (Supabase no respondió en 10s)';
      if (msg.includes('fetch') || msg.includes('CORS') || msg.includes('NetworkError')) return 'CORS o red (revisá URL Configuration en Supabase)';
      return `Error: ${msg}`;
    }
  };
}
