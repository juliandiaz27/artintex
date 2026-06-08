import type { PedidoConItems } from '../types/clienteWeb';
import { normalizarTelefono, telefonoValido } from '../utils/telefono';

export async function buscarPedidosPorTelefono(telefono: string): Promise<PedidoConItems[]> {
  if (!telefonoValido(telefono)) {
    throw new Error('Ingresá un teléfono válido con código de área.');
  }

  let res: Response;
  try {
    res = await fetch('/api/mis-pedidos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ telefono: normalizarTelefono(telefono) }),
    });
  } catch {
    throw new Error(
      import.meta.env.DEV
        ? 'No se pudo conectar con la API. Ejecutá npm run dev (no solo vite) para levantar el servidor en el puerto 3001.'
        : 'No se pudo conectar con el servidor. Revisá la conexión o intentá más tarde.'
    );
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (data as { error?: string }).error;
    if (res.status === 500 && msg?.includes('Configuración')) {
      throw new Error(
        import.meta.env.DEV
          ? 'Falta SUPABASE_SERVICE_ROLE_KEY en .env.local para consultar pedidos.'
          : 'Consulta de pedidos no disponible en este momento.'
      );
    }
    throw new Error(msg || 'No se pudieron cargar los pedidos');
  }

  return (data as { pedidos?: PedidoConItems[] }).pedidos ?? [];
}
