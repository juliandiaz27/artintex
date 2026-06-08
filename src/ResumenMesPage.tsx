/**
 * Resumen mensual: facturado en el mes, cobrado en el mes y saldo al cierre por cliente.
 */

import { useState, useEffect, useMemo } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import { getResumenPeriodo } from './services/cuentasCorrientesService';
import type { ResumenClientePeriodo } from './types/cuentasCorrientes';
import { adminPaths, adminCuentaCorrienteCliente } from './config/adminPaths';

function ymActual(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function rangoDesdeMesYYYYMM(ym: string): { desde: string; hasta: string } {
  const parts = ym.split('-').map(Number);
  const y = parts[0];
  const m = parts[1];
  if (!y || !m || m < 1 || m > 12) {
    const d = new Date();
    return {
      desde: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`,
      hasta: fechaLocalHoyDesdeDate(d),
    };
  }
  const ultimo = new Date(y, m, 0).getDate();
  return {
    desde: `${y}-${String(m).padStart(2, '0')}-01`,
    hasta: `${y}-${String(m).padStart(2, '0')}-${String(ultimo).padStart(2, '0')}`,
  };
}

function fechaLocalHoyDesdeDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatearMoneda(valor: number): string {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(valor);
}

export function ResumenMesPage() {
  const { isAdmin, loading: authLoading } = useAuth();
  const [mesSeleccionado, setMesSeleccionado] = useState(ymActual);
  const [filas, setFilas] = useState<ResumenClientePeriodo[]>([]);
  const [totales, setTotales] = useState({ facturado: 0, cobrado: 0, saldoDeudores: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { desde, hasta } = useMemo(() => rangoDesdeMesYYYYMM(mesSeleccionado), [mesSeleccionado]);

  useEffect(() => {
    if (!isAdmin) return;
    let cancelado = false;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await getResumenPeriodo(desde, hasta);
        if (cancelado) return;
        setFilas(res.filas);
        setTotales(res.totales);
      } catch (e) {
        if (!cancelado) {
          setError(e instanceof Error ? e.message : 'Error al cargar el resumen');
          setFilas([]);
        }
      } finally {
        if (!cancelado) setLoading(false);
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [isAdmin, desde, hasta]);

  if (authLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-slate-500">Cargando…</p>
      </div>
    );
  }

  if (!isAdmin) {
    return <Navigate to={adminPaths.pedidos} replace />;
  }

  const labelMes = new Date(desde + 'T12:00:00').toLocaleDateString('es-AR', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Resumen del mes</h2>
          <p className="mt-1 text-sm text-slate-600">
            Facturación y cobros con fecha en el mes elegido; el saldo es al último día del mes (corte).
          </p>
        </div>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-slate-700">Mes</span>
          <input
            type="month"
            value={mesSeleccionado}
            onChange={(e) => setMesSeleccionado(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-slate-900 shadow-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
          />
        </label>
      </div>

      <p className="text-xs text-slate-500">
        Período: <span className="font-medium text-slate-700">{desde}</span> al{' '}
        <span className="font-medium text-slate-700">{hasta}</span> ({labelMes})
      </p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Facturado en el mes</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{formatearMoneda(totales.facturado)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Cobrado en el mes</p>
          <p className="mt-2 text-2xl font-bold text-emerald-700">{formatearMoneda(totales.cobrado)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Total adeudado (al cierre)</p>
          <p className="mt-2 text-2xl font-bold text-amber-700">{formatearMoneda(totales.saldoDeudores)}</p>
          <p className="mt-1 text-xs text-slate-500">Solo saldos &gt; 0 al {hasta}</p>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">{error}</div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3">
          <h3 className="text-sm font-semibold text-slate-900">Por cliente</h3>
          <p className="text-xs text-slate-500">
            Quién facturó o cobró en el mes, y si sigue debiendo al fin de mes.
          </p>
        </div>
        {loading ? (
          <div className="px-4 py-10 text-center text-slate-500">Cargando…</div>
        ) : filas.length === 0 ? (
          <div className="px-4 py-10 text-center text-sm text-slate-500">
            No hay movimientos ni saldos para mostrar en este período.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-600">Cliente</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-slate-600">Facturado (mes)</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-slate-600">Cobrado (mes)</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-slate-600">Saldo al {hasta}</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-600">Estado</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-slate-600"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filas.map((row) => {
                  const debe = row.saldo_al_corte > 0;
                  const nombre = row.razon_social || row.nombre || '—';
                  return (
                    <tr key={row.cliente_id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <span className="font-medium text-slate-900">{nombre}</span>
                        {row.nombre && row.razon_social && row.nombre !== row.razon_social && (
                          <span className="block text-xs text-slate-500">{row.nombre}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-800">
                        {formatearMoneda(row.facturado_periodo)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-emerald-700">
                        {formatearMoneda(row.cobrado_periodo)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-medium text-slate-900">
                        {formatearMoneda(row.saldo_al_corte)}
                      </td>
                      <td className="px-4 py-3">
                        {debe ? (
                          <span className="inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
                            Debe
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">
                            Al día
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          to={adminCuentaCorrienteCliente(row.cliente_id, { corte: hasta, desde })}
                          className="text-xs font-medium text-sky-600 hover:text-sky-800"
                        >
                          Ver detalle
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
