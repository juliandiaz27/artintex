import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FormularioPedidoManual } from '../../components/pedidos/FormularioPedidoManual';
import { PedidosService } from '../../services/pedidosService';
import { ESTADOS_PEDIDO, type EstadoPedido, type PedidoConItems } from '../../types/pedido';
import { formatPrecio } from '../../utils/format';
import { formatearTelefonoDisplay } from '../../utils/telefono';
import { claseEstadoPedido, esEstadoPedido, etiquetaEstadoPedido } from '../../utils/estadoPedido';

const FILTRO_TODOS = '';

function PedidoCard({
  pedido,
  expandido,
  onToggleMensaje,
  onCambiarEstado,
  onEliminar,
  accionEnCurso,
}: {
  pedido: PedidoConItems;
  expandido: boolean;
  onToggleMensaje: () => void;
  onCambiarEstado: (estado: EstadoPedido) => void;
  onEliminar: () => void;
  accionEnCurso: boolean;
}) {
  const fecha = new Date(pedido.created_at).toLocaleString('es-AR', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
  const estadoActual = esEstadoPedido(pedido.estado) ? pedido.estado : 'pendiente';

  return (
    <article className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <header className="px-4 py-4 sm:px-5 border-b border-slate-100 bg-slate-50/80">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <h2 className="font-semibold text-slate-900 text-lg">{pedido.nombre}</h2>
              <span
                className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full ${claseEstadoPedido(estadoActual)}`}
              >
                {etiquetaEstadoPedido(estadoActual)}
              </span>
            </div>
            <p className="text-xs text-slate-500">{fecha}</p>
          </div>
          <p className="text-xl font-bold text-at-accent tabular-nums shrink-0">
            {formatPrecio(Number(pedido.total))}
          </p>
        </div>
      </header>

      <div className="px-4 py-3 sm:px-5 grid sm:grid-cols-3 gap-3 text-sm">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-0.5">
            Teléfono
          </p>
          <p className="text-slate-800 font-mono text-xs">
            {pedido.telefono_cliente
              ? formatearTelefonoDisplay(pedido.telefono_cliente)
              : '—'}
          </p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-0.5">
            Pago
          </p>
          <p className="text-slate-800">{pedido.forma_pago}</p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-0.5">
            Dirección
          </p>
          <p className="text-slate-800 line-clamp-2">{pedido.direccion || '—'}</p>
        </div>
      </div>

      {pedido.observaciones?.trim() && (
        <div className="px-4 sm:px-5 pb-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
            Observaciones
          </p>
          <p className="text-sm text-slate-700 bg-amber-50/80 border border-amber-100 rounded-lg px-3 py-2">
            {pedido.observaciones}
          </p>
        </div>
      )}

      <div className="px-4 sm:px-5 pb-4">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
          Productos ({pedido.items.length})
        </p>
        <div className="border border-slate-200 rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-[10px] uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2 w-14 text-center">Cant.</th>
                <th className="px-3 py-2">Detalle</th>
                <th className="px-3 py-2 text-right w-28">P. unit.</th>
                <th className="px-3 py-2 text-right w-28">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pedido.items.map((it) => (
                <tr key={it.id} className="text-slate-800">
                  <td className="px-3 py-2 text-center font-medium tabular-nums">{it.cantidad}</td>
                  <td className="px-3 py-2">{it.detalle}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                    {formatPrecio(it.precio_unitario)}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums font-medium">
                    {formatPrecio(it.subtotal)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-50 border-t border-slate-200">
              <tr>
                <td colSpan={3} className="px-3 py-2 text-right text-xs font-semibold text-slate-600">
                  Total
                </td>
                <td className="px-3 py-2 text-right font-bold text-at-accent tabular-nums">
                  {formatPrecio(Number(pedido.total))}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <footer className="px-4 sm:px-5 pb-4 border-t border-slate-100 pt-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-end gap-3">
          <div className="flex-1 min-w-[200px]">
            <label
              htmlFor={`estado-${pedido.id}`}
              className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1"
            >
              Estado del pedido
            </label>
            <select
              id={`estado-${pedido.id}`}
              value={estadoActual}
              disabled={accionEnCurso}
              onChange={(e) => onCambiarEstado(e.target.value as EstadoPedido)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white disabled:opacity-50"
            >
              {ESTADOS_PEDIDO.map((e) => (
                <option key={e.value} value={e.value}>
                  {e.label}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            disabled={accionEnCurso}
            onClick={onEliminar}
            className="px-4 py-2 text-sm font-medium text-red-700 border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-50"
          >
            Eliminar pedido
          </button>
        </div>

        {pedido.mensaje_whatsapp && (
          <div>
            <button
              type="button"
              onClick={onToggleMensaje}
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              {expandido ? '▲ Ocultar mensaje WhatsApp' : '▼ Ver mensaje WhatsApp'}
            </button>
            {expandido && (
              <pre className="mt-2 text-xs bg-slate-50 border border-slate-200 p-3 rounded-lg overflow-x-auto whitespace-pre-wrap text-slate-600 max-h-48">
                {pedido.mensaje_whatsapp}
              </pre>
            )}
          </div>
        )}
      </footer>
    </article>
  );
}

export function PedidosAdminPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [pedidos, setPedidos] = useState<PedidoConItems[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mostrarFormulario, setMostrarFormulario] = useState(searchParams.get('nuevo') === '1');
  const [filtroEstado, setFiltroEstado] = useState(FILTRO_TODOS);
  const [busqueda, setBusqueda] = useState('');
  const [mensajeAbierto, setMensajeAbierto] = useState<string | null>(null);
  const [accionId, setAccionId] = useState<string | null>(null);

  const cargar = () => {
    setCargando(true);
    setError(null);
    PedidosService.listarRecientesConItems(150)
      .then(setPedidos)
      .catch((e) => setError(e instanceof Error ? e.message : 'Error'))
      .finally(() => setCargando(false));
  };

  useEffect(() => {
    cargar();
  }, []);

  const pedidosFiltrados = useMemo(() => {
    const t = busqueda.trim().toLowerCase();
    return pedidos.filter((p) => {
      if (filtroEstado && p.estado !== filtroEstado) return false;
      if (!t) return true;
      return (
        p.nombre.toLowerCase().includes(t) ||
        (p.telefono_cliente || '').includes(t.replace(/\D/g, '')) ||
        (p.direccion || '').toLowerCase().includes(t) ||
        p.items.some((it) => it.detalle.toLowerCase().includes(t))
      );
    });
  }, [pedidos, filtroEstado, busqueda]);

  const abrirFormulario = () => {
    setMostrarFormulario(true);
    setSearchParams({ nuevo: '1' });
  };

  const cerrarFormulario = () => {
    setMostrarFormulario(false);
    setSearchParams({});
  };

  const totalFiltrado = pedidosFiltrados.reduce((s, p) => s + Number(p.total), 0);

  const handleCambiarEstado = async (id: string, estado: EstadoPedido) => {
    setAccionId(id);
    setError(null);
    try {
      await PedidosService.actualizarEstado(id, estado);
      setPedidos((prev) => prev.map((p) => (p.id === id ? { ...p, estado } : p)));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo actualizar el estado');
    } finally {
      setAccionId(null);
    }
  };

  const handleEliminar = async (pedido: PedidoConItems) => {
    if (
      !window.confirm(
        `¿Eliminar el pedido de ${pedido.nombre} (${formatPrecio(Number(pedido.total))})?\n\nEsta acción no se puede deshacer. Usala para borrar pedidos de prueba.`
      )
    ) {
      return;
    }
    setAccionId(pedido.id);
    setError(null);
    try {
      await PedidosService.eliminar(pedido.id);
      setPedidos((prev) => prev.filter((p) => p.id !== pedido.id));
      if (mensajeAbierto === pedido.id) setMensajeAbierto(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo eliminar el pedido');
    } finally {
      setAccionId(null);
    }
  };

  return (
    <section className="p-6 md:p-8 max-w-5xl">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Pedidos web</h1>
          <p className="text-sm text-slate-600 mt-1">
            Pedidos de la tienda o cargados a mano. Cambiá el estado o eliminá los de prueba.
          </p>
        </div>
        {!mostrarFormulario && (
          <button
            type="button"
            onClick={abrirFormulario}
            className="rounded-lg bg-at-primary px-4 py-2 text-sm font-medium text-white hover:bg-at-primary-hover"
          >
            + Cargar pedido manual
          </button>
        )}
      </header>

      {mostrarFormulario && (
        <div className="mb-6">
          <FormularioPedidoManual
            onCreado={() => {
              cerrarFormulario();
              cargar();
            }}
            onCancelar={cerrarFormulario}
          />
        </div>
      )}

      <div className="flex flex-wrap gap-3 mb-6">
        <div className="flex-1 min-w-[200px]">
          <label htmlFor="buscar-pedidos" className="sr-only">
            Buscar
          </label>
          <input
            id="buscar-pedidos"
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre, teléfono, producto…"
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div className="min-w-[180px]">
          <label htmlFor="filtro-estado" className="sr-only">
            Estado
          </label>
          <select
            id="filtro-estado"
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value)}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
          >
            <option value={FILTRO_TODOS}>Todos los estados</option>
            {ESTADOS_PEDIDO.map((e) => (
              <option key={e.value} value={e.value}>
                {e.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {!cargando && pedidos.length > 0 && (
        <p className="text-sm text-slate-600 mb-4">
          {pedidosFiltrados.length} pedido{pedidosFiltrados.length !== 1 ? 's' : ''}
          {filtroEstado || busqueda ? ` (de ${pedidos.length})` : ''}
          {pedidosFiltrados.length > 0 && (
            <span className="text-slate-500">
              {' '}
              · Total filtrado: <strong className="text-at-accent">{formatPrecio(totalFiltrado)}</strong>
            </span>
          )}
        </p>
      )}

      {cargando && <p className="text-slate-500">Cargando…</p>}
      {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

      {!cargando && pedidos.length === 0 && (
        <p className="text-slate-500">Aún no hay pedidos desde la web.</p>
      )}

      {!cargando && pedidos.length > 0 && pedidosFiltrados.length === 0 && (
        <p className="text-slate-500">Ningún pedido coincide con los filtros.</p>
      )}

      <div className="space-y-5">
        {pedidosFiltrados.map((p) => (
          <PedidoCard
            key={p.id}
            pedido={p}
            expandido={mensajeAbierto === p.id}
            accionEnCurso={accionId === p.id}
            onToggleMensaje={() => setMensajeAbierto((id) => (id === p.id ? null : p.id))}
            onCambiarEstado={(estado) => handleCambiarEstado(p.id, estado)}
            onEliminar={() => handleEliminar(p)}
          />
        ))}
      </div>
    </section>
  );
}
