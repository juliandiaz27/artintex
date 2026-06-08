/**
 * Proxy para Supabase: evita CORS haciendo que el navegador llame a nuestro dominio
 * y el servidor reenvíe la petición a Supabase (mismo origen = sin CORS).
 *
 * En Vercel: VITE_SUPABASE_ANON_KEY (o SUPABASE_ANON_KEY) debe estar en env.
 */

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

export default async function handler(req, res) {
  if (!SUPABASE_ANON_KEY) {
    res.status(500).json({ error: 'Proxy: falta VITE_SUPABASE_ANON_KEY en Vercel' });
    return;
  }

  let path = req.headers['x-supabase-proxy-path'] || req.query?.path;
  if (path && typeof path === 'string' && path.startsWith('/')) {
    try {
      path = decodeURIComponent(path);
    } catch (_) {}
  } else {
    path = null;
  }
  if (!path || !path.startsWith('/')) {
    res.status(400).json({ error: 'Proxy: falta X-Supabase-Proxy-Path (header o query path)' });
    return;
  }

  const url = `${SUPABASE_URL}${path}`;
  const authHeader = req.headers.authorization || req.headers.Authorization;
  const headers = {
    apikey: SUPABASE_ANON_KEY,
    Authorization: authHeader || `Bearer ${SUPABASE_ANON_KEY}`,
  };
  // Headers que el cliente Supabase/PostgREST necesita (paginación + conteo total)
  const forwardRequest = [
    'content-type',
    'prefer',
    'range',
    'accept',
    'accept-profile',
    'content-profile',
    'x-client-info',
  ];
  for (const name of forwardRequest) {
    const val = req.headers[name];
    if (val) headers[name] = val;
  }

  try {
    const method = req.method || 'GET';
    const fetchOptions = { method, headers };
    if (method !== 'GET' && method !== 'HEAD') {
      const raw = await readBody(req);
      if (raw.length > 0) fetchOptions.body = raw;
    }

    const response = await fetch(url, fetchOptions);
    const text = await response.text();
    if (response.status >= 400) {
      console.error('[supabase-proxy] Supabase respondió con error:', response.status, 'path:', path?.slice(0, 80), 'body:', text?.slice(0, 300));
    }
    const skipResponseHeaders = new Set([
      'content-encoding',
      'transfer-encoding',
      'connection',
      'keep-alive',
      'content-length',
    ]);
    response.headers.forEach((value, key) => {
      if (!skipResponseHeaders.has(key.toLowerCase())) {
        res.setHeader(key, value);
      }
    });
    // Content-Range es obligatorio para count=exact (paginación de la tienda)
    const contentRange = response.headers.get('content-range');
    if (contentRange) res.setHeader('Content-Range', contentRange);
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.status(response.status).send(text);
  } catch (err) {
    console.error('Supabase proxy error:', err.message);
    res.status(502).json({ error: 'Proxy error', message: err.message });
  }
}
