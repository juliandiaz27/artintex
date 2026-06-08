import { useState, useEffect } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import { adminPaths } from './config/adminPaths';
import { ClientesWebService } from './services/clientesWebService';
import { PedidosService } from './services/pedidosService';
import { ProductosService } from './services/productosService';
import type { PedidoConItems } from './types/pedido';
import { claseEstadoPedido, etiquetaEstadoPedido, esEstadoPedido } from './utils/estadoPedido';
import { formatPrecio } from './utils/format';
import { formatearTelefonoDisplay } from './utils/telefono';

interface Metricas {
  clientesWeb: number;
  totalProductos: number;
  pedidosHoy: number;
  pedidosMes: number;
  facturacionHoy: number;
  facturacionMes: number;
}

function esMismoDia(fechaIso: string, ref: Date): boolean {
  const d = new Date(fechaIso);
  return (
    d.getFullYear() === ref.getFullYear() &&
    d.getMonth() === ref.getMonth() &&
    d.getDate() === ref.getDate()
  );
}

function sumaPedidos(pedidos: { total: number; estado: string }[]): number {
  return pedidos
    .filter((p) => p.estado !== 'cancelado')
    .reduce((s, p) => s + Number(p.total), 0);
}

export function DashboardPage() {
  const { loading: authLoading, isAdmin } = useAuth();

  const [metricas, setMetricas] = useState<Metricas>({
    clientesWeb: 0,
    totalProductos: 0,
    pedidosHoy: 0,
    pedidosMes: 0,
    facturacionHoy: 0,
    facturacionMes: 0,
  });
  const [pedidosRecientes, setPedidosRecientes] = useState<PedidoConItems[]>([]);
  const [cargando, setCargando] = useState(true);

  const cargarDatos = async () => {
    try {
      setCargando(true);

      const hoy = new Date();
      const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);

      const [clientesWeb, productos, pedidos] = await Promise.all([
        ClientesWebService.listar(),
        ProductosService.obtenerTodos(),
        PedidosService.listarRecientesConItems(200),
      ]);

      const pedidosHoyList = pedidos.filter((p) => esMismoDia(p.created_at, hoy));
      const pedidosMesList = pedidos.filter((p) => new Date(p.created_at) >= inicioMes);

      setMetricas({
        clientesWeb: clientesWeb.length,
        totalProductos: productos.length,
        pedidosHoy: pedidosHoyList.length,
        pedidosMes: pedidosMesList.length,
        facturacionHoy: sumaPedidos(pedidosHoyList),
        facturacionMes: sumaPedidos(pedidosMesList),
      });

      setPedidosRecientes(pedidos.slice(0, 8));
    } catch (error) {
      console.error('Error al cargar datos del dashboard:', error);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    if (isAdmin) cargarDatos();
  }, [isAdmin]);

  if (authLoading) {
    return (
      <section className="space-y-4">
        <div className="rounded-xl bg-white shadow-sm border overflow-hidden">
          <div className="px-4 py-8 text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-slate-900" />
            <p className="mt-2 text-sm text-slate-600">Cargando...</p>
          </div>
        </div>
      </section>
    );
  }

  if (!isAdmin) {
    return <Navigate to={adminPaths.pedidos} replace />;
  }

  const formatearMoneda = (valor: number) =>
    new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(valor);

  const formatearFecha = (fecha: string) =>
    new Date(fecha).toLocaleDateString('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  if (cargando) {
    return (
      <section className="space-y-4">
        <div className="rounded-xl bg-white shadow-sm border overflow-hidden">
          <div className="px-4 py-8 text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-slate-900" />
            <p className="mt-2 text-sm text-slate-600">Cargando dashboard...</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Dashboard</h2>
          <p className="text-sm text-slate-600">
            Resumen de pedidos web —{' '}
            {new Date().toLocaleDateString('es-AR', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </p>
        </div>
        <Link
          to={`${adminPaths.pedidos}?nuevo=1`}
          className="inline-flex items-center rounded-lg bg-at-primary px-4 py-2 text-sm font-medium text-white hover:bg-at-primary-hover"
        >
          + Cargar pedido manual
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl bg-white p-6 shadow-sm border border-slate-200">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Clientes web</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{metricas.clientesWeb}</p>
          <p className="mt-1 text-xs text-slate-500">Compradores únicos por teléfono</p>
        </div>

        <div className="rounded-xl bg-white p-6 shadow-sm border border-slate-200">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Pedidos hoy</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{metricas.pedidosHoy}</p>
          <p className="mt-1 text-xs text-slate-500">{metricas.pedidosMes} en el mes</p>
        </div>

        <div className="rounded-xl bg-white p-6 shadow-sm border border-slate-200">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Facturación del mes</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{formatearMoneda(metricas.facturacionMes)}</p>
          <p className="mt-1 text-xs text-slate-500">
            {metricas.facturacionHoy > 0
              ? `${formatearMoneda(metricas.facturacionHoy)} hoy`
              : 'Sin ventas hoy'}
          </p>
        </div>

        <div className="rounded-xl bg-white p-6 shadow-sm border border-slate-200">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Productos</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{metricas.totalProductos}</p>
          <p className="mt-1 text-xs text-slate-500">En catálogo</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <div className="rounded-xl bg-white shadow-sm border border-slate-200 p-6">
            <h3 className="text-lg font-semibold text-slate-900 mb-4">Accesos rápidos</h3>
            <div className="space-y-2">
              <Link
                to={`${adminPaths.pedidos}?nuevo=1`}
                className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 hover:bg-slate-50"
              >
                <span className="text-lg">🛒</span>
                <div>
                  <p className="text-sm font-medium text-slate-900">Cargar pedido manual</p>
                  <p className="text-xs text-slate-500">Teléfono o mostrador</p>
                </div>
              </Link>
              <Link
                to={adminPaths.productosNuevo}
                className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 hover:bg-slate-50"
              >
                <span className="text-lg">📦</span>
                <div>
                  <p className="text-sm font-medium text-slate-900">Nuevo producto</p>
                  <p className="text-xs text-slate-500">Agregar al catálogo</p>
                </div>
              </Link>
              <Link
                to={adminPaths.clientesWeb}
                className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 hover:bg-slate-50"
              >
                <span className="text-lg">🛍️</span>
                <div>
                  <p className="text-sm font-medium text-slate-900">Clientes web</p>
                  <p className="text-xs text-slate-500">Ver compradores</p>
                </div>
              </Link>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2">
          <div className="rounded-xl bg-white shadow-sm border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">Pedidos recientes</h3>
              <Link to={adminPaths.pedidos} className="text-sm font-medium text-slate-600 hover:text-slate-900">
                Ver todos →
              </Link>
            </div>
            <div className="divide-y divide-slate-100">
              {pedidosRecientes.length === 0 ? (
                <div className="px-6 py-8 text-center text-sm text-slate-500">Aún no hay pedidos web</div>
              ) : (
                pedidosRecientes.map((pedido) => {
                  const estado = esEstadoPedido(pedido.estado) ? pedido.estado : 'pendiente';
                  return (
                    <div key={pedido.id} className="px-6 py-4 hover:bg-slate-50">
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-slate-900">{pedido.nombre}</p>
                            <span
                              className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${claseEstadoPedido(estado)}`}
                            >
                              {etiquetaEstadoPedido(estado)}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-1">{formatearFecha(pedido.created_at)}</p>
                          {pedido.telefono_cliente && (
                            <p className="text-xs text-slate-500 mt-0.5">
                              {formatearTelefonoDisplay(pedido.telefono_cliente)}
                            </p>
                          )}
                          <p className="text-xs text-slate-600 mt-1">
                            {pedido.items.length} producto{pedido.items.length !== 1 ? 's' : ''}
                          </p>
                        </div>
                        <p className="text-sm font-semibold text-at-accent shrink-0">
                          {formatPrecio(Number(pedido.total))}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
