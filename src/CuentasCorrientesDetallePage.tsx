/**
 * Vista detalle de Cuenta Corriente de un cliente.
 * Muestra resumen (saldo total, vencido, no vencido, última factura/pago), tabla de movimientos y aging.
 */

import { useState, useEffect, useMemo } from 'react';
import { Link, useParams, useSearchParams, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import { ClientesService } from './services/clientesService';
import { getClientesSaldos, getMovimientosCliente } from './services/cuentasCorrientesService';
import { adminPaths } from './config/adminPaths';
import type { Cliente } from './types/cliente';
import type { MovimientoUnificado } from './types/cuentasCorrientes';
import type { ClienteSaldo } from './types/cuentasCorrientes';
import { fechaLocalHoy, formatearFechaEsAR } from './utils/fechaLocal';

function formatearMoneda(valor: number): string {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(valor);
}

function formatearFecha(fecha: string | null): string {
  if (!fecha) return '—';
  return formatearFechaEsAR(fecha);
}

function tipoMovimientoLabel(tipo: string): string {
  const map: Record<string, string> = {
    factura: 'Factura',
    recibo: 'Recibo',
    nota_credito: 'Nota de crédito',
    ajuste_debito: 'Ajuste débito',
    ajuste_credito: 'Ajuste crédito',
  };
  return map[tipo] ?? tipo;
}

export function CuentasCorrientesDetallePage() {
  const { id: clienteId } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const fechaHasta = useMemo(() => {
    const raw = searchParams.get('corte') ?? searchParams.get('hasta');
    const t = raw?.trim() ?? '';
    return /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : fechaLocalHoy();
  }, [searchParams]);

  const fechaDesdeFiltro = useMemo(() => {
    const d = searchParams.get('desde')?.trim() ?? '';
    return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null;
  }, [searchParams]);

  const { isAdmin, loading: authLoading } = useAuth();
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [saldoRow, setSaldoRow] = useState<ClienteSaldo | null>(null);
  const [movimientos, setMovimientos] = useState<MovimientoUnificado[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!clienteId || !isAdmin) return;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const [clienteData, saldos, movs] = await Promise.all([
          ClientesService.obtenerPorId(clienteId),
          getClientesSaldos(fechaHasta),
          getMovimientosCliente(clienteId, fechaHasta, fechaDesdeFiltro),
        ]);
        setCliente(clienteData ?? null);
        setSaldoRow(saldos.find((s) => s.cliente_id === clienteId) ?? null);
        setMovimientos(movs);
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Error al cargar detalle';
        setError(msg);
      } finally {
        setLoading(false);
      }
    })();
  }, [clienteId, isAdmin, fechaHasta, fechaDesdeFiltro]);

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

  if (!clienteId) {
    return <Navigate to={adminPaths.contabilidadCC} replace />;
  }

  if (loading && !cliente) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-slate-500">Cargando detalle…</p>
      </div>
    );
  }

  if (!cliente) {
    return (
      <div className="space-y-4">
        <p className="text-slate-600">Cliente no encontrado.</p>
        <Link to={adminPaths.contabilidadCC} className="text-sm font-medium text-sky-600 hover:text-sky-800">
          ← Volver a Cuentas corrientes
        </Link>
      </div>
    );
  }

  const nombreDisplay = cliente.razon_social || cliente.nombre || 'Sin nombre';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Link
            to={adminPaths.contabilidadCC}
            className="text-sm font-medium text-sky-600 hover:text-sky-800"
          >
            ← Cuentas corrientes
          </Link>
          <h1 className="mt-2 text-2xl font-semibold text-slate-900">{nombreDisplay}</h1>
          {cliente.nombre && cliente.nombre !== cliente.razon_social && (
            <p className="text-sm text-slate-500">{cliente.nombre}</p>
          )}
          <p className="mt-1 text-xs text-slate-500">
            Saldo al {formatearFecha(fechaHasta)}
            {fechaDesdeFiltro
              ? ` · Movimientos del ${formatearFecha(fechaDesdeFiltro)} al ${formatearFecha(fechaHasta)}`
              : ` · Movimientos: todo el historial hasta el ${formatearFecha(fechaHasta)}`}
          </p>
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <p className="text-sm font-medium text-slate-800">Período del listado</p>
        <div className="mt-3 flex flex-wrap items-end gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600">Desde</label>
            <input
              type="date"
              value={searchParams.get('desde') ?? ''}
              onChange={(e) => {
                const v = e.target.value;
                setSearchParams(
                  (prev) => {
                    const n = new URLSearchParams(prev);
                    if (v) n.set('desde', v);
                    else n.delete('desde');
                    if (!n.get('corte')?.trim() && !n.get('hasta')?.trim()) {
                      n.set('corte', fechaLocalHoy());
                    }
                    return n;
                  },
                  { replace: true }
                );
              }}
              className="mt-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">Hasta (corte)</label>
            <input
              type="date"
              value={fechaHasta}
              onChange={(e) => {
                const v = e.target.value;
                setSearchParams(
                  (prev) => {
                    const n = new URLSearchParams(prev);
                    n.set('corte', v);
                    n.delete('hasta');
                    return n;
                  },
                  { replace: true }
                );
              }}
              className="mt-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
            />
          </div>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Dejá &quot;Desde&quot; vacío para ver todos los movimientos hasta la fecha de corte. El saldo de las tarjetas
          superiores corresponde siempre al corte (Hasta).
        </p>
      </section>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Resumen */}
      {saldoRow && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Saldo total
            </p>
            <p className="mt-2 text-xl font-bold text-slate-900">
              {formatearMoneda(saldoRow.saldo_total)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Saldo vencido
            </p>
            <p className="mt-2 text-xl font-bold text-red-600">
              {formatearMoneda(saldoRow.saldo_vencido)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Saldo no vencido
            </p>
            <p className="mt-2 text-xl font-bold text-slate-900">
              {formatearMoneda(saldoRow.saldo_corriente)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Última factura
            </p>
            <p className="mt-2 text-sm font-medium text-slate-900">
              {formatearFecha(saldoRow.fecha_ultima_factura)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Último pago
            </p>
            <p className="mt-2 text-sm font-medium text-slate-900">
              {formatearFecha(saldoRow.fecha_ultimo_pago)}
            </p>
          </div>
        </div>
      )}

      {/* Aging buckets */}
      {saldoRow && (saldoRow.bucket_0_30 > 0 || saldoRow.bucket_31_60 > 0 || saldoRow.bucket_61_90 > 0 || saldoRow.bucket_91_plus > 0) && (
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-lg font-medium text-slate-900">Antigüedad de deuda</h2>
          <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <p className="text-xs text-slate-500">0–30 días</p>
              <p className="font-medium text-slate-900">{formatearMoneda(saldoRow.bucket_0_30)}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">31–60 días</p>
              <p className="font-medium text-slate-900">{formatearMoneda(saldoRow.bucket_31_60)}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">61–90 días</p>
              <p className="font-medium text-slate-900">{formatearMoneda(saldoRow.bucket_61_90)}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">+90 días</p>
              <p className="font-medium text-slate-900">{formatearMoneda(saldoRow.bucket_91_plus)}</p>
            </div>
          </div>
        </section>
      )}

      {/* Tabla de movimientos */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <h2 className="border-b border-slate-200 px-4 py-3 text-lg font-medium text-slate-900">
          Movimientos
        </h2>
        {movimientos.length === 0 ? (
          <div className="px-4 py-8 text-center text-slate-500">
            No hay movimientos en el período elegido (o ninguno hasta el corte).
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-2 text-left text-xs font-medium text-slate-600">
                    Fecha
                  </th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-slate-600">
                    Tipo
                  </th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-slate-600">
                    Número
                  </th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-slate-600">
                    Vencimiento
                  </th>
                  <th className="px-4 py-2 text-right text-xs font-medium text-slate-600">
                    Debe
                  </th>
                  <th className="px-4 py-2 text-right text-xs font-medium text-slate-600">
                    Haber
                  </th>
                  <th className="px-4 py-2 text-right text-xs font-medium text-slate-600">
                    Saldo acum.
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {movimientos.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2 text-sm text-slate-700">
                      {formatearFecha(m.fecha)}
                    </td>
                    <td className="px-4 py-2 text-sm text-slate-700">
                      {tipoMovimientoLabel(m.tipo)}
                    </td>
                    <td className="px-4 py-2 text-sm text-slate-700">{m.numero ?? '—'}</td>
                    <td className="px-4 py-2 text-sm text-slate-600">
                      {formatearFecha(m.vencimiento)}
                    </td>
                    <td className="px-4 py-2 text-right text-sm text-slate-900">
                      {m.debe > 0 ? formatearMoneda(m.debe) : '—'}
                    </td>
                    <td className="px-4 py-2 text-right text-sm text-slate-900">
                      {m.haber > 0 ? formatearMoneda(m.haber) : '—'}
                    </td>
                    <td className="px-4 py-2 text-right text-sm font-medium text-slate-900">
                      {formatearMoneda(m.saldo_acumulado)}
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
