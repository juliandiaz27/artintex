/**
 * Ruta secreta del panel interno. Configurá en .env.local:
 *   VITE_ADMIN_PATH=/tu-ruta-privada
 * Sin barra final. Solo quien conozca la URL puede abrir el login.
 */
function normalizarAdminBase(raw: string | undefined): string {
  const fallback = '/artintex-panel-interno';
  let path = (raw?.trim() || fallback).replace(/\/+$/, '');
  if (!path.startsWith('/')) path = `/${path}`;
  if (path === '/' || path === '/administrador') return fallback;
  return path;
}

export const ADMIN_BASE = normalizarAdminBase(import.meta.env.VITE_ADMIN_PATH as string | undefined);

/** Ruta vieja: no enlazar desde la tienda; redirige al inicio si alguien la prueba */
export const LEGACY_ADMIN_BASE = '/administrador';

export const adminPaths = {
  login: `${ADMIN_BASE}/login`,
  dashboard: `${ADMIN_BASE}/dashboard`,
  clientes: `${ADMIN_BASE}/clientes`,
  productos: `${ADMIN_BASE}/productos`,
  productosHome: `${ADMIN_BASE}/productos/destacados-inicio`,
  productosNuevo: `${ADMIN_BASE}/productos/nuevo`,
  presupuestos: `${ADMIN_BASE}/presupuestos`,
  remitos: `${ADMIN_BASE}/remitos`,
  pedidos: `${ADMIN_BASE}/pedidos`,
  clientesWeb: `${ADMIN_BASE}/clientes-web`,
  vendedores: `${ADMIN_BASE}/vendedores`,
  cuentas: `${ADMIN_BASE}/cuentas`,
  cambiarPassword: `${ADMIN_BASE}/cambiar-contraseña`,
  contabilidadResumen: `${ADMIN_BASE}/contabilidad/resumen-mes`,
  contabilidadCC: `${ADMIN_BASE}/contabilidad/cuentas-corrientes`,
} as const;

export function adminProductoEditar(id: string): string {
  return `${ADMIN_BASE}/productos/editar/${encodeURIComponent(id)}`;
}

export function adminPresupuestoEditar(id: string): string {
  return `${adminPaths.presupuestos}?editar=${encodeURIComponent(id)}`;
}

export function adminCuentaCorrienteCliente(
  clienteId: string,
  query?: { corte?: string; desde?: string }
): string {
  const base = `${ADMIN_BASE}/contabilidad/cuentas-corrientes/${encodeURIComponent(clienteId)}`;
  if (!query) return base;
  const params = new URLSearchParams();
  if (query.corte) params.set('corte', query.corte);
  if (query.desde) params.set('desde', query.desde);
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}
