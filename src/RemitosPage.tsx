import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import * as OfflineRemitos from './services/offlineRemitosService';
import { ClientesService } from './services/clientesService';
import { getCache } from './utils/offlineStore';
import { TablaItems } from './components/remitos/TablaItems';
import { FormularioItem } from './components/remitos/FormularioItem';
import { VistaImpresion } from './components/remitos/VistaImpresion';
import { ToastContainer } from './components/ui/ToastContainer';
import { useToast } from './hooks/useToast';
import type { Remito, RemitoInput, RemitoItem, DatosCliente } from './types/remito';
import type { RemitoSimpleInput } from './types/remitoSimple';
import type { Cliente } from './types/cliente';
import { fechaLocalHoy } from './utils/fechaLocal';

/** Convierte datos cargados de la DB (items_data/items) al formato RemitoItem[] */
function normalizarItems(data: unknown): RemitoItem[] {
  if (data == null) return [];
  let arr: unknown[] = [];
  if (Array.isArray(data)) {
    arr = data;
  } else if (typeof data === 'object') {
    arr = [data];
  } else if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data);
      arr = Array.isArray(parsed) ? parsed : parsed ? [parsed] : [];
    } catch {
      return [];
    }
  }
  return arr.map((row: Record<string, unknown>) => {
    const cant = Number((row as { cantidad?: number }).cantidad) || 0;
    const prec = Number((row as { precio?: number }).precio) || 0;
    const desc = Number((row as { descuento?: number }).descuento) ?? 0;
    const tot = Number((row as { total?: number }).total);
    const totalNum = Number.isFinite(tot) ? tot : cant * prec * (1 - desc / 100);
    return {
      id: (row as { id?: string }).id,
      codigo: String((row as { codigo?: string }).codigo ?? (row as { marca?: string }).marca ?? ''),
      detalle: String((row as { detalle?: string }).detalle ?? (row as { detail?: string }).detail ?? ''),
      cantidad: cant,
      precio: prec,
      descuento: desc,
      total: totalNum,
    };
  });
}

export function PresupuestosPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const remitoId = searchParams.get('editar');
  
  // Estados principales
  const [remito, setRemito] = useState<Partial<RemitoInput>>({
    fecha_emision: fechaLocalHoy(),
    codigo_documento: 'COD. 06',
    tipo_documento: 'REMITO',
    condicion_venta: 'CONTADO',
    cliente_nombre: '',
    items: [],
    subtotal: 0,
    descuento_total: 0,
    total: 0,
    estado: 'borrador'
  });

  const [items, setItems] = useState<RemitoItem[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [busquedaCliente, setBusquedaCliente] = useState('');
  const [mostrarSugerenciasCliente, setMostrarSugerenciasCliente] = useState(false);
  const [clienteSeleccionadoIndex, setClienteSeleccionadoIndex] = useState(-1);
  const [mouseEnSugerencias, setMouseEnSugerencias] = useState(false);
  
  // Estados para modales
  const [mostrarFormularioItem, setMostrarFormularioItem] = useState(false);
  const [itemEditando, setItemEditando] = useState<RemitoItem | null>(null);
  const [indexItemEditando, setIndexItemEditando] = useState<number | null>(null);
  
  // Estados de carga
  const [guardando, setGuardando] = useState(false);
  const [cargandoClientes, setCargandoClientes] = useState(false);
  
  // Estados para vista de impresión
  const [mostrarVistaImpresion, setMostrarVistaImpresion] = useState(false);
  const [remitoParaImprimir, setRemitoParaImprimir] = useState<Remito | null>(null);
  
  // Estados para edición
  const [modoEdicion, setModoEdicion] = useState(false);
  const [remitoEditandoId, setRemitoEditandoId] = useState<string | null>(null);

  /** Evita que el efecto de totales sobrescriba el remito al cargar para edición */
  const acaboDeCargarParaEdicion = useRef(false);
  /** Evita mostrar el toast "Remito cargado..." dos veces (p. ej. por React Strict Mode) */
  const ultimoToastRemitoId = useRef<string | null>(null);
  const prevRemitoIdRef = useRef<string | null>(null);

  // Hook para notificaciones
  const { toasts, hideToast, showSuccess, showError } = useToast();

  // Cuando un remito creado offline se sincroniza, actualizar id en estado y URL si estamos editando ese
  useEffect(() => {
    const handler = (e: CustomEvent<{ tempId: string; realId: string }>) => {
      const { tempId, realId } = e.detail;
      if (remitoEditandoId === tempId) {
        setRemitoEditandoId(realId);
        setSearchParams(prev => {
          const next = new URLSearchParams(prev);
          next.set('editar', realId);
          return next;
        });
      }
    };
    window.addEventListener(OfflineRemitos.OFFLINE_SYNC_REMITO_CREATED, handler as EventListener);
    return () => window.removeEventListener(OfflineRemitos.OFFLINE_SYNC_REMITO_CREATED, handler as EventListener);
  }, [remitoEditandoId, setSearchParams]);

  // Cargar remito para edición si viene el parámetro (ignorar "undefined" como id inválido)
  useEffect(() => {
    const idValido = remitoId && remitoId.trim() !== '' && remitoId !== 'undefined';
    if (!idValido) {
      if (remitoId === 'undefined' || (remitoId && remitoId.trim() === '')) {
        setSearchParams(prev => {
          const next = new URLSearchParams(prev);
          next.delete('editar');
          return next;
        }, { replace: true });
      }
      return;
    }
    if (prevRemitoIdRef.current !== remitoId) {
      ultimoToastRemitoId.current = null;
      prevRemitoIdRef.current = remitoId;
    }
    cargarRemitoParaEdicion(remitoId);
  }, [remitoId, setSearchParams]);

  // Cargar clientes al buscar (solo cuando hay al menos 2 caracteres)
  useEffect(() => {
    if (busquedaCliente.length >= 2) {
      buscarClientes(busquedaCliente);
    } else {
      setClientes([]);
      setMostrarSugerenciasCliente(false);
      setClienteSeleccionadoIndex(-1);
    }
  }, [busquedaCliente]);

  // Recalcular totales cuando cambien los items (no justo después de cargar para edición)
  useEffect(() => {
    if (acaboDeCargarParaEdicion.current) {
      acaboDeCargarParaEdicion.current = false;
      return;
    }
    const subtotal = items.reduce((sum, item) => sum + (item.cantidad * item.precio), 0);
    const descuentoTotal = items.reduce((sum, item) => {
      const subtotalItem = item.cantidad * item.precio;
      return sum + (subtotalItem * (item.descuento / 100));
    }, 0);
    const total = subtotal - descuentoTotal;

    setRemito(prev => ({
      ...prev,
      items,
      subtotal,
      descuento_total: descuentoTotal,
      total
    }));
  }, [items]);

  const buscarClientes = async (termino: string) => {
    try {
      setCargandoClientes(true);
      const resultados = await ClientesService.buscar(termino);
      setClientes(resultados);
      setMostrarSugerenciasCliente(true);
    } catch (error) {
      if (!navigator.onLine) {
        const cached = await getCache<Cliente[]>('clientes');
        if (cached?.length) {
          const t = termino.toLowerCase();
          const filtrados = cached.filter(
            c =>
              (c.razon_social && c.razon_social.toLowerCase().includes(t)) ||
              (c.nombre && c.nombre.toLowerCase().includes(t)) ||
              (c.codigo && c.codigo.toLowerCase().includes(t)) ||
              (c.localidad && c.localidad.toLowerCase().includes(t))
          );
          setClientes(filtrados);
          setMostrarSugerenciasCliente(true);
        }
      } else {
        console.error('Error al buscar clientes:', error);
      }
    } finally {
      setCargandoClientes(false);
    }
  };

  const seleccionarCliente = (cliente: Cliente) => {
    setRemito(prev => ({
      ...prev,
      cliente_razon_social: cliente.razon_social,
      cliente_nombre: cliente.nombre || '',
      cliente_telefono: cliente.telefono,
      cliente_direccion: cliente.direccion,
      cliente_localidad: cliente.localidad,
      cliente_colegio: cliente.localidad,
      cliente_numero_cliente: cliente.numero_cliente
    }));
    setBusquedaCliente(cliente.razon_social);
    setMostrarSugerenciasCliente(false);
    setClienteSeleccionadoIndex(-1);
  };

  const handleAgregarItem = () => {
    setItemEditando(null);
    setIndexItemEditando(null);
    setMostrarFormularioItem(true);
  };

  const handleEditarItem = (index: number, item: RemitoItem) => {
    setItemEditando(item);
    setIndexItemEditando(index);
    setMostrarFormularioItem(true);
  };

  const handleGuardarItem = (item: RemitoItem) => {
    if (indexItemEditando !== null) {
      // Editar item existente
      const nuevosItems = [...items];
      nuevosItems[indexItemEditando] = item;
      setItems(nuevosItems);
      showSuccess('Item actualizado correctamente');
      setMostrarFormularioItem(false);
      setItemEditando(null);
      setIndexItemEditando(null);
    } else {
      // Agregar nuevo item (comportamiento normal, no múltiples)
      setItems(prev => [...prev, item]);
      showSuccess('Item agregado correctamente');
      setMostrarFormularioItem(false);
    }
  };

  const handleGuardarItemsMultiples = (itemsMultiples: RemitoItem[]) => {
    // Agregar todos los items de una vez
    setItems(prev => [...prev, ...itemsMultiples]);
    showSuccess(`${itemsMultiples.length} ${itemsMultiples.length === 1 ? 'item agregado' : 'items agregados'} correctamente`);
    setMostrarFormularioItem(false);
  };

  const handleEliminarItem = (index: number) => {
    const nuevosItems = items.filter((_, i) => i !== index);
    setItems(nuevosItems);
    showSuccess('Item eliminado correctamente');
  };

  const handleLimpiarItems = () => {
    if (items.length > 0 && confirm('¿Estás seguro de limpiar todos los items?')) {
      setItems([]);
      showSuccess('Items limpiados correctamente');
    }
  };

  const handleGuardarBorrador = async () => {
    if (!(remito.cliente_razon_social?.trim() || remito.cliente_nombre?.trim())) {
      showError('Debe seleccionar un cliente');
      return;
    }

    if (items.length === 0) {
      showError('Debe agregar al menos un item');
      return;
    }
    const itemSinCantidad = items.find(i => !Number.isFinite(i.cantidad) || i.cantidad <= 0);
    if (itemSinCantidad) {
      showError('Todos los ítems deben tener una cantidad mayor a 0. Revisá el ítem: ' + (itemSinCantidad.detalle || 'sin detalle'));
      return;
    }

    try {
      setGuardando(true);
      
      // Crear remito simplificado para guardar (nombre = Recibe, razon_social = Cliente)
      const remitoSimple: RemitoSimpleInput = {
        fecha: remito.fecha_emision!,
        nombre: remito.cliente_nombre!,
        razon_social: remito.cliente_razon_social || remito.cliente_nombre!,
        total: remito.total!,
        estado: 'borrador',
        cliente_telefono: remito.cliente_telefono,
        cliente_direccion: remito.cliente_direccion,
        cliente_colegio: remito.cliente_localidad ?? remito.cliente_colegio,
        cliente_localidad: remito.cliente_localidad ?? remito.cliente_colegio,
        cliente_numero_cliente: remito.cliente_numero_cliente,
        observaciones: remito.observaciones,
        items_data: items
      };

      if (modoEdicion && remitoEditandoId) {
        // Actualizar remito existente
        await OfflineRemitos.actualizar(remitoEditandoId, remitoSimple);
        showSuccess('Borrador actualizado correctamente');
      } else {
        // Crear nuevo remito
        await OfflineRemitos.crear(remitoSimple);
        showSuccess('Borrador guardado correctamente');
      }
      handleNuevoRemito();
    } catch (error) {
      console.error('Error al guardar borrador:', error);
      showError('Error al guardar el borrador');
    } finally {
      setGuardando(false);
    }
  };

  const handleFinalizarRemito = async () => {
    if (!(remito.cliente_razon_social?.trim() || remito.cliente_nombre?.trim())) {
      showError('Debe seleccionar un cliente');
      return;
    }

    if (items.length === 0) {
      showError('Debe agregar al menos un item');
      return;
    }
    const itemSinCantidadValida = items.find(i => !Number.isFinite(i.cantidad) || i.cantidad <= 0);
    if (itemSinCantidadValida) {
      showError('Todos los ítems deben tener una cantidad mayor a 0. Revisá el ítem: ' + (itemSinCantidadValida.detalle || 'sin detalle'));
      return;
    }

    try {
      setGuardando(true);
      
      // Crear remito simplificado para guardar (nombre = Recibe, razon_social = Cliente)
      const remitoSimple: RemitoSimpleInput = {
        fecha: remito.fecha_emision!,
        nombre: remito.cliente_nombre!,
        razon_social: remito.cliente_razon_social || remito.cliente_nombre!,
        total: remito.total!,
        estado: 'impreso',
        cliente_telefono: remito.cliente_telefono,
        cliente_direccion: remito.cliente_direccion,
        cliente_colegio: remito.cliente_localidad ?? remito.cliente_colegio,
        cliente_localidad: remito.cliente_localidad ?? remito.cliente_colegio,
        cliente_numero_cliente: remito.cliente_numero_cliente,
        observaciones: remito.observaciones,
        items_data: items
      };

      let remitoCreado;
      if (modoEdicion && remitoEditandoId) {
        // Actualizar remito existente y cambiar estado a impreso
        remitoCreado = await OfflineRemitos.actualizar(remitoEditandoId, remitoSimple);
        showSuccess(`Remito ${remitoCreado.numero_comprobante || 'generado'} finalizado correctamente`);
      } else {
        // Crear nuevo remito
        remitoCreado = await OfflineRemitos.crear(remitoSimple);
        showSuccess(`Remito ${remitoCreado.numero_comprobante || 'generado'} creado correctamente`);
      }

      // Refrescar desde servidor/caché para tener el numero_comprobante correcto (evita 0000 al imprimir)
      const remitoRefrescado = await OfflineRemitos.obtenerPorId(remitoCreado.id);
      const numeroParaImpresion = remitoRefrescado?.numero_comprobante || remitoCreado.numero_comprobante || '0000';
      
      // Crear remito completo para vista de impresión
      const remitoCompleto: Remito = {
        id: remitoCreado.id,
        numero_comprobante: numeroParaImpresion,
        fecha_emision: remito.fecha_emision!,
        codigo_documento: remito.codigo_documento!,
        tipo_documento: remito.tipo_documento!,
        condicion_venta: remito.condicion_venta!,
        cliente_nombre: remito.cliente_nombre!,
        cliente_razon_social: remito.cliente_razon_social,
        cliente_colegio: remito.cliente_colegio,
        cliente_telefono: remito.cliente_telefono,
        cliente_direccion: remito.cliente_direccion,
        cliente_carro: remito.cliente_carro,
        cliente_numero_cliente: remito.cliente_numero_cliente,
        cliente_localidad: remito.cliente_localidad ?? remito.cliente_colegio,
        subtotal: remito.subtotal!,
        descuento_total: remito.descuento_total!,
        total: remito.total!,
        observaciones: remito.observaciones,
        items: items,
        created_at: remitoCreado.created_at,
        estado: 'finalizado'
      };
      
      // Mostrar vista de impresión automáticamente
      setRemitoParaImprimir(remitoCompleto);
      setMostrarVistaImpresion(true);
      
      handleNuevoRemito();
    } catch (error: any) {
      console.error('Error al finalizar remito:', error);
      const mensajeError = error?.message || 'Error al finalizar el remito. Verifica la consola para más detalles.';
      showError(mensajeError);
    } finally {
      setGuardando(false);
    }
  };

  const handleNuevoRemito = () => {
    setRemito({
      fecha_emision: fechaLocalHoy(),
      codigo_documento: 'COD. 06',
      tipo_documento: 'REMITO',
      condicion_venta: 'CONTADO',
      cliente_nombre: '',
      cliente_razon_social: '',
      cliente_localidad: '',
      cliente_numero_cliente: '',
      items: [],
      subtotal: 0,
      descuento_total: 0,
      total: 0,
      estado: 'borrador'
    });
    setItems([]);
    setBusquedaCliente('');
    setClientes([]);
    setMostrarSugerenciasCliente(false);
    setClienteSeleccionadoIndex(-1);
    
    // Limpiar modo edición
    setModoEdicion(false);
    setRemitoEditandoId(null);
    
    showSuccess(modoEdicion ? 'Remito limpiado' : 'Nuevo presupuesto iniciado');
  };

  const handleVistaPrevia = () => {
    if (!(remito.cliente_razon_social?.trim() || remito.cliente_nombre?.trim())) {
      showError('Debe seleccionar un cliente para la vista previa');
      return;
    }

    if (items.length === 0) {
      showError('Debe agregar al menos un item para la vista previa');
      return;
    }

    const remitoTemporal: Remito = {
      id: 'preview',
      numero_comprobante: 'VISTA PREVIA',
      fecha_emision: remito.fecha_emision!,
      codigo_documento: remito.codigo_documento!,
      tipo_documento: remito.tipo_documento!,
      condicion_venta: remito.condicion_venta!,
      cliente_nombre: remito.cliente_nombre!,
      cliente_razon_social: remito.cliente_razon_social,
      cliente_colegio: remito.cliente_colegio,
      cliente_telefono: remito.cliente_telefono,
      cliente_direccion: remito.cliente_direccion,
      cliente_carro: remito.cliente_carro,
      cliente_numero_cliente: remito.cliente_numero_cliente,
      cliente_localidad: remito.cliente_localidad ?? remito.cliente_colegio,
      subtotal: remito.subtotal!,
      descuento_total: remito.descuento_total!,
      total: remito.total!,
      observaciones: remito.observaciones,
      items: items,
      created_at: new Date().toISOString(),
      estado: 'borrador'
    };

    setRemitoParaImprimir(remitoTemporal);
    setMostrarVistaImpresion(true);
  };

  const cargarRemitoParaEdicion = async (id: string) => {
    try {
      acaboDeCargarParaEdicion.current = true;
      const remitoExistente = await OfflineRemitos.obtenerPorId(id);
      
      if (remitoExistente) {
        if (import.meta.env?.DEV) {
          console.log('[Presupuestos] Remito cargado para edición:', {
            id: remitoExistente.id,
            fecha: remitoExistente.fecha,
            nombre: remitoExistente.nombre,
            razon_social: remitoExistente.razon_social,
            items_count: Array.isArray(remitoExistente.items_data) ? remitoExistente.items_data.length : 0
          });
        }
        const tieneDatos = (remitoExistente.fecha && remitoExistente.fecha.trim() !== '') ||
          (remitoExistente.nombre && remitoExistente.nombre.trim() !== '') ||
          (remitoExistente.razon_social && remitoExistente.razon_social.trim() !== '') ||
          (Array.isArray(remitoExistente.items_data) && remitoExistente.items_data.length > 0);
        if (!tieneDatos) {
          showError('Este remito no tiene datos guardados (fecha, cliente o ítems). Revisá en Supabase la fila de la tabla remitos.');
        }
        // Cargar datos del remito en el formulario (borrador o impreso)
        setRemito({
          fecha_emision: remitoExistente.fecha,
          codigo_documento: 'COD. 06',
          tipo_documento: 'REMITO',
          condicion_venta: 'CONTADO',
          cliente_razon_social: remitoExistente.razon_social,
          cliente_nombre: remitoExistente.nombre,
          cliente_telefono: remitoExistente.cliente_telefono,
          cliente_direccion: remitoExistente.cliente_direccion,
          cliente_colegio: remitoExistente.cliente_colegio,
          cliente_numero_cliente: remitoExistente.cliente_numero_cliente,
          cliente_localidad: remitoExistente.cliente_localidad ?? remitoExistente.cliente_colegio,
          observaciones: remitoExistente.observaciones,
          items: normalizarItems(remitoExistente.items_data),
          subtotal: 0,
          descuento_total: 0,
          total: remitoExistente.total,
          estado: remitoExistente.estado === 'impreso' ? 'finalizado' : 'borrador'
        });

        // Cargar items (normalizar por si la DB devuelve otro formato o columnas items/items_data)
        setItems(normalizarItems(remitoExistente.items_data));

        // Configurar búsqueda de cliente
        setBusquedaCliente(remitoExistente.nombre ?? remitoExistente.razon_social ?? '');
        
        // Activar modo edición
        setModoEdicion(true);
        setRemitoEditandoId(id);
        
        if (ultimoToastRemitoId.current !== id) {
          ultimoToastRemitoId.current = id;
          showSuccess(remitoExistente.estado === 'impreso' ? 'Remito cargado para editar' : 'Cargando remito borrador para continuar');
        }
      } else {
        showError('El remito no existe');
      }
    } catch (error) {
      console.error('Error al cargar remito:', error);
      showError('Error al cargar el remito');
    }
  };

  const formatearMoneda = (valor: number) => {
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS'
    }).format(valor);
  };

  return (
    <section className="space-y-6">
      {/* Header */}
      <header className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            {modoEdicion ? 'Continuar Remito' : 'Nuevo Presupuesto'}
          </h2>
          <p className="text-sm text-slate-600">
            {modoEdicion 
              ? 'Continuar editando remito en borrador'
              : 'Crear presupuesto / cotización para cliente'
            }
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={handleNuevoRemito}
            className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            🗒️ {modoEdicion ? 'Limpiar' : 'Nuevo presupuesto'}
          </button>
          <button 
            onClick={handleGuardarBorrador}
            disabled={guardando}
            className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            💾 Guardar borrador
          </button>
          <button 
            onClick={handleVistaPrevia}
            className="inline-flex items-center rounded-lg border border-blue-300 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-800 hover:bg-blue-100"
          >
            👁️ Vista previa
          </button>
          <button 
            onClick={handleFinalizarRemito}
            disabled={guardando}
            className="inline-flex items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            ✅ Generar Remito
        </button>
        </div>
      </header>

      {/* Información del remito */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Datos del documento */}
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">Documento</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Fecha de Emisión
              </label>
              <input
                type="date"
                value={remito.fecha_emision}
                onChange={(e) => setRemito(prev => ({ ...prev, fecha_emision: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Código
              </label>
              <input
                type="text"
                value={remito.codigo_documento}
                onChange={(e) => setRemito(prev => ({ ...prev, codigo_documento: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Tipo
              </label>
              <input
                type="text"
                value={remito.tipo_documento}
                onChange={(e) => setRemito(prev => ({ ...prev, tipo_documento: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>
          </div>
        </div>

        {/* Búsqueda de cliente */}
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">Cliente</h3>
          <div className="space-y-4">
            <div className="relative">
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Buscar Cliente
              </label>
              <input
                type="text"
                name="cliente-busqueda-remito"
                autoComplete="off"
                value={busquedaCliente}
                onChange={(e) => {
                  const valor = e.target.value;
                  setBusquedaCliente(valor);
                  setClienteSeleccionadoIndex(-1);
                  // Si se borra la búsqueda, limpiar también los datos del cliente
                  if (valor.length === 0) {
                    setRemito(prev => ({
                      ...prev,
                      cliente_nombre: '',
                      cliente_razon_social: '',
                      cliente_telefono: '',
                      cliente_direccion: '',
                      cliente_colegio: '',
                      cliente_localidad: '',
                      cliente_numero_cliente: ''
                    }));
                  }
                }}
                onFocus={(e) => {
                  // Solo mostrar sugerencias si hay texto y clientes
                  if (busquedaCliente.length >= 2 && clientes.length > 0) {
                    setMostrarSugerenciasCliente(true);
                  }
                }}
                onBlur={() => {
                  // Solo cerrar si el mouse no está sobre las sugerencias
                  if (!mouseEnSugerencias) {
                    setTimeout(() => {
                      if (!mouseEnSugerencias) {
                        setMostrarSugerenciasCliente(false);
                      }
                    }, 200);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown' && clientes.length > 0) {
                    e.preventDefault();
                    setClienteSeleccionadoIndex(prev => 
                      prev < clientes.length - 1 ? prev + 1 : prev
                    );
                  } else if (e.key === 'ArrowUp' && clientes.length > 0) {
                    e.preventDefault();
                    setClienteSeleccionadoIndex(prev => prev > 0 ? prev - 1 : -1);
                  } else if (e.key === 'Enter' && clienteSeleccionadoIndex >= 0 && clientes[clienteSeleccionadoIndex]) {
                    e.preventDefault();
                    seleccionarCliente(clientes[clienteSeleccionadoIndex]);
                  } else if (e.key === 'Enter' && clientes.length === 1) {
                    e.preventDefault();
                    seleccionarCliente(clientes[0]);
                  }
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                placeholder="Escriba para buscar..."
              />
              
              {/* Sugerencias de clientes */}
              {mostrarSugerenciasCliente && clientes.length > 0 && (
                <div 
                  className="sugerencias-cliente absolute z-20 w-full mt-1 bg-white border border-slate-300 rounded-lg shadow-lg max-h-72 overflow-y-auto"
                  onMouseEnter={() => setMouseEnSugerencias(true)}
                  onMouseLeave={() => {
                    setMouseEnSugerencias(false);
                    setTimeout(() => {
                      setMostrarSugerenciasCliente(false);
                    }, 100);
                  }}
                >
                  {clientes.map((cliente, index) => (
                    <button
                      key={cliente.id}
                      type="button"
                      onClick={() => {
                        seleccionarCliente(cliente);
                      }}
                      onMouseEnter={() => setClienteSeleccionadoIndex(index)}
                      className={`w-full px-3 py-2 text-left border-b border-slate-100 last:border-b-0 transition-colors cursor-pointer ${
                        index === clienteSeleccionadoIndex 
                          ? 'bg-blue-50 hover:bg-blue-100' 
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="font-medium text-slate-900">{cliente.razon_social}</div>
                      {cliente.nombre && (
                        <div className="text-xs text-slate-500">{cliente.nombre}</div>
                      )}
                      {cliente.localidad && (
                        <div className="text-xs text-slate-400">{cliente.localidad}</div>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
            
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Condición de Venta
              </label>
              <input
                type="text"
                value={remito.condicion_venta}
                onChange={(e) => setRemito(prev => ({ ...prev, condicion_venta: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>
          </div>
        </div>

        {/* Datos del cliente */}
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">Datos del Cliente</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Cliente (Razón social)
              </label>
              <input
                type="text"
                value={remito.cliente_razon_social || ''}
                onChange={(e) => setRemito(prev => ({ ...prev, cliente_razon_social: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                placeholder="Ej: Colegio Mariano Moreno"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Recibe (Nombre de quien recibe)
              </label>
              <input
                type="text"
                value={remito.cliente_nombre || ''}
                onChange={(e) => setRemito(prev => ({ ...prev, cliente_nombre: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                placeholder="Nombre de quien recibe"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Dirección</label>
                <input
                  type="text"
                  value={remito.cliente_direccion || ''}
                  onChange={(e) => setRemito(prev => ({ ...prev, cliente_direccion: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                  placeholder="Dirección"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Teléfono</label>
                <input
                  type="text"
                  value={remito.cliente_telefono || ''}
                  onChange={(e) => setRemito(prev => ({ ...prev, cliente_telefono: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                  placeholder="Teléfono"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">N° Cliente (días)</label>
                <input
                  type="text"
                  value={remito.cliente_numero_cliente || ''}
                  onChange={(e) => setRemito(prev => ({ ...prev, cliente_numero_cliente: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                  placeholder="Ej: 1000, 2000, 3000"
                />
              </div>
            </div>
            <div className="mt-4">
              <label className="block text-sm font-medium text-slate-700 mb-1">Barrio (localidad)</label>
              <input
                type="text"
                value={remito.cliente_localidad ?? remito.cliente_colegio ?? ''}
                onChange={(e) => setRemito(prev => ({ ...prev, cliente_localidad: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                placeholder="Barrio / localidad"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Items del remito */}
      <div className="bg-white rounded-xl shadow-sm border p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-slate-900">Items del Presupuesto</h3>
          <div className="flex items-center gap-2">
            <button
              onClick={handleAgregarItem}
              className="inline-flex items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              + Agregar Item
            </button>
            {items.length > 0 && (
              <button
                onClick={handleLimpiarItems}
                className="inline-flex items-center rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
              >
                🗑️ Limpiar Items
              </button>
            )}
          </div>
        </div>

        <TablaItems
          items={items}
          onEditarItem={handleEditarItem}
          onEliminarItem={handleEliminarItem}
          onAgregarItem={handleAgregarItem}
        />
      </div>

      {/* Observaciones */}
      <div className="bg-white rounded-xl shadow-sm border p-6">
        <h3 className="text-lg font-semibold text-slate-900 mb-4">Observaciones</h3>
        <textarea
          value={remito.observaciones || ''}
          onChange={(e) => setRemito(prev => ({ ...prev, observaciones: e.target.value }))}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
          rows={3}
          placeholder="Notas, devoluciones, condiciones especiales, etc."
        />
      </div>

      {/* Modal para agregar/editar item */}
      {mostrarFormularioItem && (
        <FormularioItem
          item={itemEditando}
          onGuardar={handleGuardarItem}
          onGuardarMultiples={handleGuardarItemsMultiples}
          modoMultiples={!itemEditando} // Modo múltiples solo cuando no se está editando
          onCancelar={() => {
            setMostrarFormularioItem(false);
            setItemEditando(null);
            setIndexItemEditando(null);
          }}
        />
      )}

      {/* Vista de impresión */}
      {mostrarVistaImpresion && remitoParaImprimir && (
        <VistaImpresion
          remito={remitoParaImprimir}
          onCerrar={() => {
            setMostrarVistaImpresion(false);
            setRemitoParaImprimir(null);
          }}
          onRegistrarImpresion={remitoParaImprimir.id && remitoParaImprimir.id !== 'preview' ? async (remitoId) => {
            const email = user?.email || 'desconocido';
            await OfflineRemitos.registrarImpresion(remitoId, email);
          } : undefined}
        />
      )}

      <ToastContainer toasts={toasts} onHideToast={hideToast} />
    </section>
  );
}
