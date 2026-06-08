/**
 * Página principal de Cuentas Corrientes (saldos deudores por cliente).
 * Muestra resumen en cards, tabla de clientes con saldos y filtros.
 * Solo accesible para administradores.
 */

import { useState, useEffect, useMemo } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import { getClientesSaldos } from './services/cuentasCorrientesService';
import { adminPaths, adminCuentaCorrienteCliente } from './config/adminPaths';
import type { ClienteSaldo } from './types/cuentasCorrientes';
import {
  fechaLocalHoy,
  fechaPrimeroMarzoAnioActual,
  formatearFechaEsAR,
} from './utils/fechaLocal';

function formatearMoneda(valor: number): string {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(valor);
}

function formatearFecha(fecha: string | null): string {
  if (!fecha) return '—';
  return formatearFechaEsAR(fecha);
}

function BadgeEstado({ estado }: { estado: ClienteSaldo['estado'] }) {
  const clases =
    estado === 'al_dia'
      ? 'bg-emerald-100 text-emerald-800'
      : estado === 'vencido'
        ? 'bg-red-100 text-red-800'
        : estado === 'pendiente'
          ? 'bg-amber-100 text-amber-800'
          : 'bg-slate-100 text-slate-700';
  const texto =
    estado === 'al_dia' ? 'Al día' : estado === 'vencido' ? 'Vencido' : 'Pendiente';
  return (
    <span className={`inline-flex rounded px-2 py-0.5 text-xs font-medium ${clases}`}>
      {texto}
    </span>
  );
}

export function CuentasCorrientesPage() {
  const { isAdmin, loading: authLoading } = useAuth();
  const [saldos, setSaldos] = useState<ClienteSaldo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [soloConDeuda, setSoloConDeuda] = useState(false);
  const [soloVencidos, setSoloVencidos] = useState(false);
  const [soloAlDia, setSoloAlDia] = useState(false);
  const [fechaDesde, setFechaDesde] = useState(() => fechaPrimeroMarzoAnioActual());
  const [fechaHasta, setFechaHasta] = useState(() => fechaLocalHoy());

  const cargar = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getClientesSaldos(fechaHasta);
      setSaldos(data);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Error al cargar saldos';
      setError(msg);
      setSaldos([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) cargar();
  }, [isAdmin, fechaHasta]);

  const filtrados = useMemo(() => {
    let list = saldos;
    if (busqueda.trim()) {
      const t = busqueda.toLowerCase();
      list = list.filter(
        (s) =>
          (s.nombre ?? '').toLowerCase().includes(t) ||
          (s.razon_social ?? '').toLowerCase().includes(t)
      );
    }
    if (soloConDeuda) list = list.filter((s) => s.saldo_total > 0);
    if (soloVencidos) list = list.filter((s) => s.estado === 'vencido');
    if (soloAlDia) list = list.filter((s) => s.estado === 'al_dia');
    return list;
  }, [saldos, busqueda, soloConDeuda, soloVencidos, soloAlDia]);

  const resumen = useMemo(() => {
    const totalAdeudado = saldos.reduce((s, c) => s + (c.saldo_total > 0 ? c.saldo_total : 0), 0);
    const conDeuda = saldos.filter((c) => c.saldo_total > 0).length;
    const alDia = saldos.filter((c) => c.estado === 'al_dia').length;
    const vencidos = saldos.filter((c) => c.estado === 'vencido').length;
    return { totalAdeudado, conDeuda, alDia, vencidos };
  }, [saldos]);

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

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">Cuentas corrientes</h2>
        <p className="mt-1 text-sm text-slate-600">
          Saldos deudores por cliente al corte elegido (Hasta). En el detalle, los movimientos se listan entre Desde y
          Hasta; dejá Desde vacío para ver todo el historial hasta el corte.
        </p>
      </div>

      {/* Cards resumen */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Total adeudado
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {formatearMoneda(resumen.totalAdeudado)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Clientes con deuda
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{resumen.conDeuda}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Clientes al día
          </p>
          <p className="mt-2 text-2xl font-bold text-emerald-600">{resumen.alDia}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Deuda vencida
          </p>
          <p className="mt-2 text-2xl font-bold text-red-600">{resumen.vencidos}</p>
        </div>
      </div>

      {/* Filtros */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-4">
          <div className="min-w-[200px] flex-1">
            <label className="block text-sm font-medium text-slate-700">
              Buscar (nombre o razón social)
            </label>
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Nombre o razón social..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 shadow-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Desde (movimientos)</label>
            <input
              type="date"
              value={fechaDesde}
              onChange={(e) => setFechaDesde(e.target.value)}
              className="mt-1 rounded-lg border border-slate-300 px-3 py-2 text-slate-900 shadow-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
            />
            <p className="mt-0.5 text-xs text-slate-500">Por defecto 1 de marzo del año en curso</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Hasta (corte / saldos)</label>
            <input
              type="date"
              value={fechaHasta}
              onChange={(e) => setFechaHasta(e.target.value)}
              className="mt-1 rounded-lg border border-slate-300 px-3 py-2 text-slate-900 shadow-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
            />
            <p className="mt-0.5 text-xs text-slate-500">Saldos y tope del listado de movimientos</p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={soloConDeuda}
                onChange={(e) => setSoloConDeuda(e.target.checked)}
                className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
              <span className="text-sm text-slate-700">Solo con deuda</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={soloVencidos}
                onChange={(e) => setSoloVencidos(e.target.checked)}
                className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
              <span className="text-sm text-slate-700">Solo vencidos</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={soloAlDia}
                onChange={(e) => setSoloAlDia(e.target.checked)}
                className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
              <span className="text-sm text-slate-700">Solo al día</span>
            </label>
          </div>
          <button
            type="button"
            onClick={cargar}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-slate-800"
          >
            Actualizar
          </button>
        </div>
      </section>

      {/* Tabla */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        {error && (
          <div className="border-b border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
            {error}
          </div>
        )}
        {loading ? (
          <div className="px-4 py-8 text-center text-slate-500">Cargando saldos…</div>
        ) : filtrados.length === 0 ? (
          <div className="px-4 py-8 text-center text-slate-500">
            No hay clientes que coincidan con los filtros.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-600">
                    Cliente
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-slate-600">
                    Saldo actual
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-slate-600">
                    Saldo vencido
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-slate-600">
                    Corriente
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-slate-600">
                    1–30 días
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-slate-600">
                    31–60
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-slate-600">
                    61–90
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-slate-600">
                    +90
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-600">
                    Última factura
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-600">
                    Último pago
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-600">
                    Estado
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-600">
                    Acción
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {filtrados.map((row) => (
                  <tr key={row.cliente_id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-sm text-slate-900">
                      <span className="font-medium">{row.razon_social || row.nombre || '—'}</span>
                      {row.nombre && row.razon_social && row.nombre !== row.razon_social && (
                        <span className="block text-xs text-slate-500">{row.nombre}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-sm font-medium text-slate-900">
                      {formatearMoneda(row.saldo_total)}
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-slate-700">
                      {formatearMoneda(row.saldo_vencido)}
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-slate-700">
                      {formatearMoneda(row.saldo_corriente)}
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-slate-700">
                      {formatearMoneda(row.bucket_0_30)}
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-slate-700">
                      {formatearMoneda(row.bucket_31_60)}
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-slate-700">
                      {formatearMoneda(row.bucket_61_90)}
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-slate-700">
                      {formatearMoneda(row.bucket_91_plus)}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-600">
                      {formatearFecha(row.fecha_ultima_factura)}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-600">
                      {formatearFecha(row.fecha_ultimo_pago)}
                    </td>
                    <td className="px-4 py-3">
                      <BadgeEstado estado={row.estado} />
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={adminCuentaCorrienteCliente(row.cliente_id, {
                          corte: fechaHasta,
                          desde: fechaDesde.trim() || undefined,
                        })}
                        className="text-sm font-medium text-sky-600 hover:text-sky-800"
                      >
                        Ver detalle
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
