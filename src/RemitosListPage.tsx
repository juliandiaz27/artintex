import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import * as OfflineRemitos from './services/offlineRemitosService';
import {
  crearMovimiento,
  eliminarMovimientoCc,
  obtenerRecibosPorRemitoIds,
  resolverClienteIdDesdeRemito,
} from './services/cuentasCorrientesService';
import { VistaImpresion } from './components/remitos/VistaImpresion';
import { ToastContainer } from './components/ui/ToastContainer';
import { useToast } from './hooks/useToast';
import type { RemitoSimple } from './types/remitoSimple';
import type { Remito } from './types/remito';
import { adminPaths, adminPresupuestoEditar } from './config/adminPaths';
import type { CCMovimiento } from './types/cuentasCorrientes';
import { fechaLocalHoy, formatearFechaEsAR } from './utils/fechaLocal';

const LIMITE_INICIAL_REMITOS = 50;
const CARGAR_MAS_PASO = 50;

export function RemitosListPage() {
  const { user, profile } = useAuth();
  const isAdmin = profile?.role === 'admin';
  const navigate = useNavigate();
  const [remitos, setRemitos] = useState<RemitoSimple[]>([]);
  const [remitosFiltrados, setRemitosFiltrados] = useState<RemitoSimple[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<'todos' | 'borrador' | 'impreso'>('todos');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');
  const [mostrados, setMostrados] = useState(LIMITE_INICIAL_REMITOS);

  // Estados para vista de impresión
  const [mostrarVistaImpresion, setMostrarVistaImpresion] = useState(false);
  const [remitoParaImprimir, setRemitoParaImprimir] = useState<Remito | null>(null);

  /** Recibos CC vinculados a remitos (solo admin; requiere columna remito_id en Supabase). */
  const [reciboPorRemito, setReciboPorRemito] = useState<Record<string, CCMovimiento>>({});
  const [menuAccionesId, setMenuAccionesId] = useState<string | null>(null);
  const [modalPago, setModalPago] = useState<RemitoSimple | null>(null);
  const [medioPago, setMedioPago] = useState<'efectivo' | 'transferencia' | null>(null);
  const [fechaPago, setFechaPago] = useState(() => fechaLocalHoy());
  const [guardandoPago, setGuardandoPago] = useState(false);

  // Hook para notificaciones
  const { toasts, hideToast, showSuccess, showError } = useToast();
  const colSpanTabla = isAdmin ? 8 : 7;

  // Cargar remitos al montar el componente
  useEffect(() => {
    cargarRemitos();
  }, []);

  useEffect(() => {
    if (!menuAccionesId) return;
    const cerrar = () => setMenuAccionesId(null);
    document.addEventListener('click', cerrar);
    return () => document.removeEventListener('click', cerrar);
  }, [menuAccionesId]);

  useEffect(() => {
    if (!isAdmin) {
      setReciboPorRemito({});
      return;
    }
    const impresoIds = remitos.filter((r) => r.estado === 'impreso').map((r) => r.id);
    if (impresoIds.length === 0) {
      setReciboPorRemito({});
      return;
    }
    let cancelado = false;
    obtenerRecibosPorRemitoIds(impresoIds)
      .then((map) => {
        if (cancelado) return;
        const rec: Record<string, CCMovimiento> = {};
        map.forEach((v, k) => {
          rec[k] = v;
        });
        setReciboPorRemito(rec);
      })
      .catch((e) => {
        if (!cancelado) console.error(e);
      });
    return () => {
      cancelado = true;
    };
  }, [remitos, isAdmin]);

  useEffect(() => {
    if (!modalPago) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !guardandoPago) {
        setModalPago(null);
        setMedioPago(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalPago, guardandoPago]);

  // Filtrar remitos cuando cambien la búsqueda, filtro o fechas
  useEffect(() => {
    let filtrados = remitos;

    // Filtrar por estado
    if (filtroEstado !== 'todos') {
      filtrados = filtrados.filter(remito => remito.estado === filtroEstado);
    }

    // Filtrar por búsqueda (evitar pantalla en blanco si nombre/razon_social son null)
    if (busqueda.trim()) {
      const termino = busqueda.toLowerCase();
      filtrados = filtrados.filter(remito => {
        const nombre = (remito.nombre ?? '').toLowerCase();
        const razon = (remito.razon_social ?? '').toLowerCase();
        const numero = (remito.numero_comprobante ?? '').toLowerCase();
        return nombre.includes(termino) || razon.includes(termino) || numero.includes(termino);
      });
    }

    // Filtrar por rango de fechas
    if (fechaDesde || fechaHasta) {
      filtrados = filtrados.filter(remito => {
        const fechaRemito = (remito.fecha || '').split('T')[0];
        if (fechaDesde && fechaRemito < fechaDesde) return false;
        if (fechaHasta && fechaRemito > fechaHasta) return false;
        return true;
      });
    }

    setRemitosFiltrados(filtrados);
    setMostrados(LIMITE_INICIAL_REMITOS);
  }, [remitos, busqueda, filtroEstado, fechaDesde, fechaHasta]);

  const remitosVisibles = remitosFiltrados.slice(0, mostrados);
  const hayMasRemitos = remitosFiltrados.length > mostrados;

  const cargarRemitos = async () => {
    try {
      setCargando(true);
      setError(null);
      const data = await OfflineRemitos.obtenerTodos();
      setRemitos(data);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Error al cargar remitos';
      setError(errorMessage);
      showError(errorMessage);
    } finally {
      setCargando(false);
    }
  };

  const handleEliminarRemito = async (id: string) => {
    try {
      const remito = remitos.find(r => r.id === id);
      await OfflineRemitos.eliminar(id);
      setRemitos(prev => prev.filter(r => r.id !== id));
      showSuccess(`Remito ${remito?.numero_comprobante || 'borrador'} eliminado correctamente`);
    } catch (err) {
      console.error('Error al eliminar remito:', err);
      const errorMessage = err instanceof Error ? err.message : 'Error al eliminar remito';
      showError(errorMessage);
    }
  };

  /** Clonar un remito: mismo pedido/ítems, sin cliente. El nuevo número lo asigna la BD. */
  const handleClonarRemito = async (remito: RemitoSimple) => {
    try {
      const items = remito.items_data && Array.isArray(remito.items_data) ? remito.items_data : [];
      const total = items.length > 0
        ? items.reduce((sum: number, item: { cantidad?: number; precio?: number }) =>
            sum + ((item.cantidad ?? 0) * (item.precio ?? 0)), 0)
        : remito.total ?? 0;
      const fechaHoy = fechaLocalHoy();
      const creado = await OfflineRemitos.crear({
        fecha: fechaHoy,
        nombre: '',
        razon_social: '',
        total,
        estado: 'borrador',
        items_data: items,
        observaciones: remito.observaciones,
      });
      if (!creado?.id) {
        showError('No se pudo crear el remito clonado (falta id). Reintentá.');
        return;
      }
      setRemitos(prev => [creado, ...prev]);
      showSuccess(`Remito clonado (será N° ${creado.numero_comprobante ?? '—'}). Seleccioná el cliente.`);
      navigate(adminPresupuestoEditar(creado.id));
    } catch (err) {
      console.error('Error al clonar remito:', err);
      const errorMessage = err instanceof Error ? err.message : 'Error al clonar remito';
      showError(errorMessage);
    }
  };

  const handleVerImprimir = async (remitoSimple: RemitoSimple) => {
    try {
      // Obtener items guardados
      const items = remitoSimple.items_data && Array.isArray(remitoSimple.items_data) 
        ? remitoSimple.items_data 
        : [];

      // Calcular subtotal y descuento desde los items si están disponibles
      let subtotal = remitoSimple.total;
      let descuentoTotal = 0;

      if (items.length > 0) {
        subtotal = items.reduce((sum, item) => sum + (item.cantidad * item.precio), 0);
        descuentoTotal = items.reduce((sum, item) => {
          const subtotalItem = item.cantidad * item.precio;
          return sum + (subtotalItem * (item.descuento / 100));
        }, 0);
      }

      // Reconstruir remito completo desde datos simplificados (nombre = Recibe, razon_social = Cliente)
      const remitoCompleto: Remito = {
        id: remitoSimple.id,
        numero_comprobante: remitoSimple.numero_comprobante || '0000',
        fecha_emision: remitoSimple.fecha,
        codigo_documento: 'COD. 06',
        tipo_documento: 'REMITO',
        condicion_venta: 'CONTADO',
        cliente_nombre: remitoSimple.nombre,
        cliente_razon_social: remitoSimple.razon_social,
        cliente_colegio: remitoSimple.cliente_colegio,
        cliente_telefono: remitoSimple.cliente_telefono,
        cliente_direccion: remitoSimple.cliente_direccion,
        cliente_numero_cliente: remitoSimple.cliente_numero_cliente,
        cliente_localidad: remitoSimple.cliente_localidad ?? remitoSimple.cliente_colegio,
        cliente_carro: undefined,
        subtotal: subtotal,
        descuento_total: descuentoTotal,
        total: remitoSimple.total,
        observaciones: remitoSimple.observaciones,
        items: items,
        created_at: remitoSimple.created_at,
        estado: remitoSimple.estado === 'impreso' ? 'finalizado' : 'borrador',
        impreso_por: remitoSimple.impreso_por,
        fecha_impresion: remitoSimple.fecha_impresion
      };

      setRemitoParaImprimir(remitoCompleto);
      setMostrarVistaImpresion(true);
    } catch (error) {
      console.error('Error al cargar remito para imprimir:', error);
      showError('Error al cargar el remito para imprimir');
    }
  };

  const formatearMoneda = (valor: number) => {
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS'
    }).format(valor);
  };

  const formatearFecha = (fecha: string) => formatearFechaEsAR(fecha);

  const handleClickPago = async (remito: RemitoSimple) => {
    if (reciboPorRemito[remito.id]) return;
    try {
      const cid = await resolverClienteIdDesdeRemito(remito.nombre ?? '', remito.razon_social ?? '');
      if (!cid) {
        showError(
          'No hay cliente en la base que coincida con este remito. Revisá nombre y razón social o cargá el cliente en Clientes.'
        );
        return;
      }
      setMedioPago(null);
      setFechaPago(fechaLocalHoy());
      setModalPago(remito);
    } catch (e) {
      showError(e instanceof Error ? e.message : 'Error al verificar cliente');
    }
  };

  const handleConfirmarPago = async () => {
    if (!modalPago || !medioPago) return;
    setGuardandoPago(true);
    try {
      const clienteId = await resolverClienteIdDesdeRemito(
        modalPago.nombre ?? '',
        modalPago.razon_social ?? ''
      );
      if (!clienteId) {
        showError('No se encontró el cliente. Actualizá el remito e intentá de nuevo.');
        return;
      }
      const obs = medioPago === 'efectivo' ? 'Pago en efectivo' : 'Pago por transferencia';
      const creado = await crearMovimiento({
        cliente_id: clienteId,
        tipo: 'recibo',
        numero: modalPago.numero_comprobante ?? undefined,
        fecha: fechaPago,
        monto: modalPago.total ?? 0,
        observaciones: obs,
        remito_id: modalPago.id,
      });
      setReciboPorRemito((prev) => ({ ...prev, [modalPago.id]: creado }));
      setModalPago(null);
      setMedioPago(null);
      showSuccess('Pago registrado en cuenta corriente.');
    } catch (e) {
      showError(e instanceof Error ? e.message : 'Error al registrar pago');
    } finally {
      setGuardandoPago(false);
    }
  };

  const handleMarcarDebe = async (remito: RemitoSimple) => {
    const recibo = reciboPorRemito[remito.id];
    if (!recibo) return;
    if (
      !confirm(
        '¿Quitar el pago de cuenta corriente? El saldo del cliente volverá a mostrar este remito como pendiente de cobro.'
      )
    ) {
      return;
    }
    try {
      await eliminarMovimientoCc(recibo.id);
      setReciboPorRemito((prev) => {
        const n = { ...prev };
        delete n[remito.id];
        return n;
      });
      showSuccess('Marcado como Debe (recibo eliminado en cuenta corriente).');
    } catch (e) {
      showError(e instanceof Error ? e.message : 'Error al actualizar');
    }
  };

  const getEstadoBadge = (estado: string) => {
    switch (estado) {
      case 'borrador':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
            📝 Borrador
          </span>
        );
      case 'impreso':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
            ✅ Impreso
          </span>
        );
      case 'anulado':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
            ❌ Anulado
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
            {estado}
          </span>
        );
    }
  };

  if (cargando) {
    return (
      <section className="space-y-4">
        <div className="rounded-xl bg-white shadow-sm border overflow-hidden">
          <div className="px-4 py-8 text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-slate-900"></div>
            <p className="mt-2 text-sm text-slate-600">Cargando remitos...</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <header className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Remitos</h2>
          <p className="text-sm text-slate-600">
            Lista de remitos generados (borradores e impresos)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to={adminPaths.presupuestos}
            className="inline-flex items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            + Nuevo Presupuesto
          </Link>
        </div>
      </header>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-4">
          <p className="text-sm text-red-800">{error}</p>
          <button 
            onClick={cargarRemitos}
            className="mt-2 text-sm text-red-600 hover:text-red-800 font-medium"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* Estadísticas: 3 columnas (empleado) o 4 (admin) para ocupar todo el ancho */}
      {remitos.length > 0 && (
        <div
          className={`grid grid-cols-1 gap-4 ${isAdmin ? 'md:grid-cols-4' : 'md:grid-cols-3'}`}
        >
          <div className="bg-white rounded-xl shadow-sm border p-4">
            <div className="text-2xl font-bold text-slate-900">{remitosFiltrados.length}</div>
            <div className="text-sm text-slate-600">
              {remitosFiltrados.length === remitos.length ? 'Total remitos' : 'Remitos (filtro activo)'}
            </div>
          </div>
          <div className="bg-white rounded-xl shadow-sm border p-4">
            <div className="text-2xl font-bold text-yellow-600">
              {remitosFiltrados.filter(r => r.estado === 'borrador').length}
            </div>
            <div className="text-sm text-slate-600">Borradores</div>
          </div>
          <div className="bg-white rounded-xl shadow-sm border p-4">
            <div className="text-2xl font-bold text-green-600">
              {remitosFiltrados.filter(r => r.estado === 'impreso').length}
            </div>
            <div className="text-sm text-slate-600">Impresos</div>
          </div>
          {isAdmin && (
            <div className="bg-white rounded-xl shadow-sm border p-4">
              <div className="text-2xl font-bold text-slate-900">
                {formatearMoneda(remitosFiltrados.reduce((sum, r) => sum + (r.total ?? 0), 0))}
              </div>
              <div className="text-sm text-slate-600">Total facturado</div>
            </div>
          )}
        </div>
      )}

      {/* Filtros y búsqueda */}
      <div className="rounded-xl bg-white shadow-sm border overflow-hidden">
        <div className="px-4 py-3 border-b space-y-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <input
                type="search"
                placeholder="Buscar por cliente o número..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="flex-1 min-w-[180px] rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
              <select
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value as 'todos' | 'borrador' | 'impreso')}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              >
                <option value="todos">Todos los estados</option>
                <option value="borrador">Solo borradores</option>
                <option value="impreso">Solo impresos</option>
              </select>
            </div>
            {(busqueda || filtroEstado !== 'todos' || fechaDesde || fechaHasta) && (
              <button
                onClick={() => {
                  setBusqueda('');
                  setFiltroEstado('todos');
                  setFechaDesde('');
                  setFechaHasta('');
                }}
                className="text-sm text-slate-500 hover:text-slate-700"
              >
                Limpiar filtros
              </button>
            )}
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-sm text-slate-600">Facturado entre:</span>
            <input
              type="date"
              value={fechaDesde}
              onChange={(e) => setFechaDesde(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              title="Desde fecha"
            />
            <span className="text-sm text-slate-500">y</span>
            <input
              type="date"
              value={fechaHasta}
              onChange={(e) => setFechaHasta(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              title="Hasta fecha"
            />
          </div>
        </div>
        
        {/* Tabla de remitos */}
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left font-medium">N° Remito</th>
                <th className="px-4 py-3 text-left font-medium">Fecha</th>
                <th className="px-4 py-3 text-left font-medium">Cliente</th>
                <th className="px-4 py-3 text-right font-medium">Total</th>
                <th className="px-4 py-3 text-center font-medium">Estado</th>
                <th className="px-4 py-3 text-left font-medium text-slate-600">Impreso por / Fecha</th>
                {isAdmin && (
                  <th className="px-4 py-3 text-center font-medium text-slate-600 whitespace-nowrap">
                    Cuenta corriente
                  </th>
                )}
                <th className="px-4 py-3 text-right font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {remitosVisibles.length === 0 ? (
                <tr>
                  <td
                    colSpan={colSpanTabla}
                    className="px-4 py-8 text-center text-sm text-slate-500"
                  >
                    {busqueda || filtroEstado !== 'todos' || fechaDesde || fechaHasta
                      ? 'No se encontraron remitos con los filtros aplicados'
                      : 'No hay remitos registrados. ¡Crea el primero!'
                    }
                  </td>
                </tr>
              ) : (
                remitosVisibles.map((remito) => (
                  <tr key={remito.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-mono text-sm">
                        {remito.numero_comprobante || (
                          <span className="text-slate-400 italic">Sin número</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {formatearFecha(remito.fecha)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {remito.nombre}
                      </div>
                      <div className="text-xs text-slate-500">
                        {remito.razon_social}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">
                      {formatearMoneda(remito.total)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {getEstadoBadge(remito.estado)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {(remito.impreso_por || remito.fecha_impresion) ? (
                        <div className="text-xs">
                          <div className="font-medium text-slate-700">{remito.impreso_por || '—'}</div>
                          <div className="text-slate-500">
                            {remito.fecha_impresion
                              ? new Date(remito.fecha_impresion).toLocaleString('es-AR', {
                                  day: '2-digit',
                                  month: '2-digit',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })
                              : '—'}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400 text-xs">—</span>
                      )}
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-3 text-center align-middle">
                        {remito.estado === 'impreso' ? (
                          (() => {
                            const tieneRecibo = Boolean(reciboPorRemito[remito.id]);
                            const recibo = reciboPorRemito[remito.id];
                            return (
                              <div
                                className="inline-flex flex-col items-center gap-0.5"
                                title={
                                  tieneRecibo
                                    ? `${recibo?.observaciones ?? 'Pagado'} · ${formatearFechaEsAR(recibo?.fecha ?? '')}`
                                    : 'Pendiente de cobro (debe)'
                                }
                              >
                                <div
                                  className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 shadow-sm"
                                  role="group"
                                  aria-label="Estado de cobranza en cuenta corriente"
                                >
                                  <button
                                    type="button"
                                    onClick={() => tieneRecibo && handleMarcarDebe(remito)}
                                    disabled={!tieneRecibo}
                                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                                      !tieneRecibo
                                        ? 'bg-slate-800 text-white'
                                        : 'text-slate-600 hover:bg-slate-200'
                                    }`}
                                  >
                                    Debe
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => !tieneRecibo && handleClickPago(remito)}
                                    disabled={tieneRecibo}
                                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                                      tieneRecibo
                                        ? 'bg-emerald-700 text-white'
                                        : 'text-slate-600 hover:bg-slate-200'
                                    }`}
                                  >
                                    Pago
                                  </button>
                                </div>
                              </div>
                            );
                          })()
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    )}
                    <td className="px-4 py-3 text-right align-middle">
                      <div className="relative flex justify-end">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMenuAccionesId((id) => (id === remito.id ? null : remito.id));
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50"
                        >
                          Acciones
                          <span className="text-slate-400" aria-hidden>
                            ▾
                          </span>
                        </button>
                        {menuAccionesId === remito.id && (
                          <div
                            className="absolute right-0 top-full z-30 mt-1 min-w-[11rem] rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
                            onClick={(e) => e.stopPropagation()}
                            role="menu"
                          >
                            {remito.estado === 'impreso' && (
                              <>
                                <Link
                                  to={adminPresupuestoEditar(remito.id)}
                                  className="block px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                                  role="menuitem"
                                  onClick={() => setMenuAccionesId(null)}
                                >
                                  Editar
                                </Link>
                                <button
                                  type="button"
                                  className="w-full px-3 py-2 text-left text-sm text-blue-600 hover:bg-slate-50"
                                  role="menuitem"
                                  onClick={() => {
                                    setMenuAccionesId(null);
                                    handleVerImprimir(remito);
                                  }}
                                >
                                  Ver / Imprimir
                                </button>
                                <button
                                  type="button"
                                  className="w-full px-3 py-2 text-left text-sm text-emerald-600 hover:bg-slate-50"
                                  role="menuitem"
                                  onClick={() => {
                                    setMenuAccionesId(null);
                                    handleClonarRemito(remito);
                                  }}
                                >
                                  Clonar
                                </button>
                              </>
                            )}
                            {remito.estado === 'borrador' && (
                              <>
                                <Link
                                  to={adminPresupuestoEditar(remito.id)}
                                  className="block px-3 py-2 text-left text-sm text-green-600 hover:bg-slate-50"
                                  role="menuitem"
                                  onClick={() => setMenuAccionesId(null)}
                                >
                                  Continuar
                                </Link>
                                <button
                                  type="button"
                                  className="w-full px-3 py-2 text-left text-sm text-emerald-600 hover:bg-slate-50"
                                  role="menuitem"
                                  onClick={() => {
                                    setMenuAccionesId(null);
                                    handleClonarRemito(remito);
                                  }}
                                >
                                  Clonar
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              className="w-full px-3 py-2 text-left text-sm text-red-600 hover:bg-slate-50"
                              role="menuitem"
                              onClick={() => {
                                setMenuAccionesId(null);
                                if (confirm('¿Estás seguro de eliminar este remito?')) {
                                  handleEliminarRemito(remito.id);
                                }
                              }}
                            >
                              Eliminar
                            </button>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {hayMasRemitos && (
          <div className="px-4 py-3 border-t border-slate-100 flex justify-center">
            <button
              type="button"
              onClick={() => setMostrados(prev => Math.min(prev + CARGAR_MAS_PASO, remitosFiltrados.length))}
              className="text-sm font-medium text-slate-700 hover:text-slate-900 py-2 px-4 rounded-lg border border-slate-300 hover:bg-slate-50"
            >
              Cargar más ({remitosVisibles.length} de {remitosFiltrados.length})
            </button>
          </div>
        )}
      </div>

      {/* Vista de impresión */}
      {mostrarVistaImpresion && remitoParaImprimir && (
        <VistaImpresion
          remito={remitoParaImprimir}
          onCerrar={() => {
            setMostrarVistaImpresion(false);
            setRemitoParaImprimir(null);
          }}
          onRegistrarImpresion={async (remitoId) => {
            const email = user?.email || 'desconocido';
            await OfflineRemitos.registrarImpresion(remitoId, email);
            const actualizado = await OfflineRemitos.obtenerPorId(remitoId);
            if (actualizado && remitoParaImprimir.id === remitoId) {
              setRemitoParaImprimir(prev => prev ? { ...prev, impreso_por: actualizado.impreso_por, fecha_impresion: actualizado.fecha_impresion } : null);
            }
          }}
        />
      )}

      {modalPago && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-pago-titulo"
          onClick={() => {
            if (!guardandoPago) {
              setModalPago(null);
              setMedioPago(null);
            }
          }}
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="modal-pago-titulo" className="text-lg font-semibold text-slate-900">
              Registrar pago en cuenta corriente
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Remito N° <span className="font-mono">{modalPago.numero_comprobante ?? '—'}</span> ·{' '}
              {formatearMoneda(modalPago.total ?? 0)}
            </p>
            <p className="mt-3 text-sm font-medium text-slate-800">¿Cómo pagó el cliente?</p>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => setMedioPago('efectivo')}
                className={`flex-1 rounded-lg border-2 px-3 py-2.5 text-sm font-medium transition-colors ${
                  medioPago === 'efectivo'
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                }`}
              >
                Efectivo
              </button>
              <button
                type="button"
                onClick={() => setMedioPago('transferencia')}
                className={`flex-1 rounded-lg border-2 px-3 py-2.5 text-sm font-medium transition-colors ${
                  medioPago === 'transferencia'
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                }`}
              >
                Transferencia
              </button>
            </div>
            <label className="mt-4 block text-sm text-slate-700">
              <span className="font-medium">Fecha del pago</span>
              <input
                type="date"
                value={fechaPago}
                onChange={(e) => setFechaPago(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 shadow-sm"
              />
            </label>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={guardandoPago}
                onClick={() => {
                  setModalPago(null);
                  setMedioPago(null);
                }}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!medioPago || guardandoPago}
                onClick={handleConfirmarPago}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {guardandoPago ? 'Guardando…' : 'Registrar pago'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ToastContainer toasts={toasts} onHideToast={hideToast} />
    </section>
  );
}
