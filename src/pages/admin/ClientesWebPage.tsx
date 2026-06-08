import { useCallback, useEffect, useMemo, useState } from 'react';
import { ClientesWebService } from '../../services/clientesWebService';
import type { ClienteWeb } from '../../types/clienteWeb';
import { formatPrecio } from '../../utils/format';

export function ClientesWebPage() {
  const [clientes, setClientes] = useState<ClienteWeb[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState('');

  const cargar = useCallback(async () => {
    try {
      setCargando(true);
      setError(null);
      const data = await ClientesWebService.listar();
      setClientes(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const filtrados = useMemo(() => {
    const t = busqueda.trim().toLowerCase();
    if (!t) return clientes;
    return clientes.filter(
      (c) =>
        c.nombre.toLowerCase().includes(t) ||
        c.telefono_display.toLowerCase().includes(t) ||
        c.telefono_norm.includes(t.replace(/\D/g, ''))
    );
  }, [clientes, busqueda]);

  return (
    <section className="p-6 md:p-8">
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Clientes web</h1>
        <p className="text-sm text-slate-600 mt-1">
          Compradores que pidieron desde la web o cargados manualmente. Se agrupan por teléfono según los
          pedidos guardados.
        </p>
      </header>

      <input
        type="search"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        placeholder="Buscar por nombre o teléfono…"
        className="mb-4 w-full max-w-md border border-slate-300 rounded-lg px-3 py-2 text-sm"
      />

      {cargando && <p className="text-slate-500">Cargando…</p>}
      {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

      {!cargando && filtrados.length === 0 && (
        <p className="text-slate-500">
          {clientes.length === 0
            ? 'Todavía no hay pedidos desde la web con teléfono.'
            : 'Ningún resultado para esa búsqueda.'}
        </p>
      )}

      {!cargando && filtrados.length > 0 && (
        <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Nombre</th>
                <th className="px-4 py-3">Teléfono</th>
                <th className="px-4 py-3 text-center">Pedidos</th>
                <th className="px-4 py-3 text-right">Total comprado</th>
                <th className="px-4 py-3">Último pedido</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtrados.map((c) => (
                <tr key={c.telefono_norm}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{c.nombre}</p>
                    {c.direccion && (
                      <p className="text-xs text-slate-500 line-clamp-1">{c.direccion}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">{c.telefono_display}</td>
                  <td className="px-4 py-3 text-center tabular-nums">{c.cantidad_pedidos}</td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums">
                    {formatPrecio(c.total_comprado)}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                    {new Date(c.ultimo_pedido).toLocaleString('es-AR')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="mt-4 text-xs text-slate-500">
        Detalle de cada pedido en{' '}
        <Link to={adminPaths.pedidos} className="hover:underline">
          Pedidos web
        </Link>
        .
      </p>
    </section>
  );
}
