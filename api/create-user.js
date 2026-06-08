/**
 * Crea un nuevo usuario en Supabase Auth (Vercel serverless).
 * Solo puede ser llamado por un usuario con role 'admin' en public.profiles.
 * Requiere en Vercel: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
 */

import { createUserHandler } from './create-user-handler.js';

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Método no permitido' });
    return;
  }

  let body = {};
  try {
    const raw = await readBody(req);
    if (raw.length) body = JSON.parse(raw.toString());
  } catch {
    res.status(400).json({ error: 'Body JSON inválido' });
    return;
  }

  const token = req.headers.authorization?.startsWith('Bearer ')
    ? req.headers.authorization.slice(7)
    : null;

  const { statusCode, body: resultBody } = await createUserHandler({
    token,
    email: body.email,
    password: body.password,
    role: body.role,
  });

  res.status(statusCode).json(resultBody);
}
