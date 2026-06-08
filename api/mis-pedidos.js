import { misPedidosHandler } from './mis-pedidos-handler.js';
import { clientIpFromRequest } from './rate-limit.mjs';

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

  const { statusCode, body: result } = await misPedidosHandler({
    telefono: body.telefono,
    clientIp: clientIpFromRequest(req),
  });
  res.status(statusCode).json(result);
}
