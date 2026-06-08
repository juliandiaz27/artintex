import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ProductosService, type ImportCsvProgress, type ImportarProductosCsvResult } from './services/productosService';
import { getCache } from './utils/offlineStore';
import { TablaProductos } from './components/productos/TablaProductos';
import { QuickEditProducto } from './components/productos/QuickEditProducto';
import { ToastContainer } from './components/ui/ToastContainer';
import { useToast } from './hooks/useToast';
import { exportarACSV, leerArchivoCSV } from './utils/csvUtils';
import {
  PRODUCTOS_CSV_EXPORT_COLUMNS,
  parsearFilasProductoCsv,
  productoParaCsvExport,
} from './utils/productosCsv';
import type { Producto, ProductoOrden, ProductoOrdenCampo } from './types/producto';
import { adminPaths } from './config/adminPaths';
import { supabaseApiError } from './utils/supabaseRequestLog';

const PAGINA_SIZE = ProductosService.PAGINA_UI;
const DEBOUNCE_BUSQUEDA_MS = 400;

function resumirErroresImportCsv(errores: string[]): string {
  let noEncontrado = 0;
  let rateLimit = 0;
  let lote = 0;
  let otro = 0;
  for (const e of errores) {
    if (/no encontrado/i.test(e)) noEncontrado++;
    else if (/too many|solicitudes|límite/i.test(e)) rateLimit++;
    else if (/^Lote /i.test(e)) lote++;
    else otro++;
  }
  const partes: string[] = [];
  if (noEncontrado) {
    partes.push(
      `${noEncontrado} no encontrados (activá «Crear productos nuevos» si vienen del sistema)`
    );
  }
  if (rateLimit) partes.push(`${rateLimit} por límite de solicitudes (esperá 1 min y reintentá)`);
  if (lote) partes.push(`${lote} lotes con error (detalle en consola F12)`);
  if (otro) partes.push(`${otro} otros`);
  return partes.join(' · ');
}

export function ProductosPage() {
  const navigate = useNavigate();
  const [productos, setProductos] = useState<Producto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [cargandoBusqueda, setCargandoBusqueda] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [hayMas, setHayMas] = useState(false);
  const [esBusqueda, setEsBusqueda] = useState(false);
  
  
  // Estados para importar/exportar
  const [importando, setImportando] = useState(false);
  const [exportando, setExportando] = useState(false);
  const [mostrarModalImportar, setMostrarModalImportar] = useState(false);
  const [crearNuevosEnImport, setCrearNuevosEnImport] = useState(true);
  const [progresoImport, setProgresoImport] = useState<ImportCsvProgress | null>(null);
  const [resultadoImport, setResultadoImport] = useState<ImportarProductosCsvResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Selección múltiple para edición masiva
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [mostrarModalPrecioMasivo, setMostrarModalPrecioMasivo] = useState(false);
  const [precioMasivo, setPrecioMasivo] = useState('');
  const [aplicandoPrecioMasivo, setAplicandoPrecioMasivo] = useState(false);
  const [orden, setOrden] = useState<ProductoOrden>({ campo: 'detalle', asc: true });
  const [quickEdit, setQuickEdit] = useState<Producto | null>(null);
  const [guardandoQuick, setGuardandoQuick] = useState(false);

  // Hook para notificaciones
  const { toasts, hideToast, showSuccess, showError, showInfo } = useToast();

  // Carga inicial: primera página (100 productos)
  useEffect(() => {
    cargarPrimeraPagina();
  }, []);

  // Búsqueda en todo el catálogo (con debounce). Si se limpia, volver al listado paginado.
  useEffect(() => {
    const termino = busqueda.trim();
    if (!termino) {
      setEsBusqueda(false);
      // Solo recargar primera página si el usuario estaba en búsqueda y limpió (evita doble carga al montar)
      if (esBusqueda) cargarPrimeraPagina();
      return;
    }
    const t = setTimeout(() => {
      setCargandoBusqueda(true);
      setError(null);
      ProductosService.buscar(termino, PAGINA_SIZE, 0, orden)
        .then((data) => {
          setProductos(data);
          setEsBusqueda(true);
          setHayMas(data.length === PAGINA_SIZE);
        })
        .catch(async (err) => {
          if (!navigator.onLine) {
            const cached = await getCache<Producto[]>('productos');
            if (cached?.length) {
              const t = termino.toLowerCase();
              const filtrados = cached.filter(
                (p) =>
                  (p.detalle || '').toLowerCase().includes(t) ||
                  (p.marca || '').toLowerCase().includes(t) ||
                  (p.codigo || '').toLowerCase().includes(t)
              );
              setProductos(filtrados.slice(0, PAGINA_SIZE));
              setHayMas(filtrados.length > PAGINA_SIZE);
              setEsBusqueda(true);
              setError(null);
            } else {
              setError('Sin conexión. No hay productos en caché.');
              setProductos([]);
            }
          } else {
            const msg = err instanceof Error ? err.message : 'Error al buscar';
            setError(msg);
            setProductos([]);
          }
        })
        .finally(() => setCargandoBusqueda(false));
    }, DEBOUNCE_BUSQUEDA_MS);
    return () => clearTimeout(t);
  }, [busqueda, orden]);

  useEffect(() => {
    if (busqueda.trim()) return;
    cargarPrimeraPagina();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orden]);

  // Atajos de teclado globales
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+N o Cmd+N para nuevo producto (solo si no hay formulario abierto)
      if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
        e.preventDefault();
        navigate(adminPaths.productosNuevo);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigate]);

  const cargarPrimeraPagina = async () => {
    try {
      setCargando(true);
      setError(null);
      const data = await ProductosService.obtenerPaginado(0, PAGINA_SIZE, orden);
      setProductos(data);
      setHayMas(data.length === PAGINA_SIZE);
      setEsBusqueda(false);
    } catch (err) {
      if (!navigator.onLine) {
        const cached = await getCache<Producto[]>('productos');
        if (cached?.length) {
          setProductos(cached.slice(0, PAGINA_SIZE));
          setHayMas(cached.length > PAGINA_SIZE);
          setEsBusqueda(false);
          setError(null);
          showSuccess('Sin conexión: mostrando productos en caché');
        } else {
          setError('Sin conexión y sin datos en caché. Conectate y abrí el Dashboard para cargar productos.');
          showError('Sin conexión. No hay productos en caché.');
        }
      } else {
        const errorMessage = err instanceof Error ? err.message : 'Error al cargar productos';
        setError(errorMessage);
        showError(errorMessage);
        setProductos([]);
      }
    } finally {
      setCargando(false);
    }
  };

  const cargarMasProductos = async () => {
    if (cargandoMas || !hayMas) return;
    if (esBusqueda) {
      await cargarMasBusqueda();
      return;
    }
    try {
      setCargandoMas(true);
      const data = await ProductosService.obtenerPaginado(productos.length, PAGINA_SIZE, orden);
      setProductos((prev) => [...prev, ...data]);
      setHayMas(data.length === PAGINA_SIZE);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Error al cargar más');
    } finally {
      setCargandoMas(false);
    }
  };

  const cargarMasBusqueda = async () => {
    const termino = busqueda.trim();
    if (!termino || cargandoMas || !hayMas) return;
    try {
      setCargandoMas(true);
      const data = await ProductosService.buscar(termino, PAGINA_SIZE, productos.length, orden);
      setProductos((prev) => [...prev, ...data]);
      setHayMas(data.length === PAGINA_SIZE);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Error al cargar más resultados');
    } finally {
      setCargandoMas(false);
    }
  };

  /** Para reintentar y para "Borrar todos" / flujos que necesitan recargar la lista */
  const cargarProductos = () => cargarPrimeraPagina();

  const handleNuevoProducto = () => {
    navigate(adminPaths.productosNuevo);
  };

  const handleEliminarProducto = async (id: string) => {
    try {
      const producto = productos.find(p => p.id === id);
      await ProductosService.eliminar(id);
      setProductos(prev => prev.filter(p => p.id !== id));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      showSuccess(`Producto "${producto?.detalle || 'desconocido'}" eliminado correctamente`);
    } catch (err) {
      console.error('Error al eliminar producto:', err);
      const errorMessage = err instanceof Error ? err.message : 'Error al eliminar producto';
      showError(errorMessage);
    }
  };

  const handleOrdenChange = (campo: ProductoOrdenCampo) => {
    setOrden((prev) => ({
      campo,
      asc: prev.campo === campo ? !prev.asc : campo === 'created_at' ? false : true,
    }));
  };

  const handleDuplicar = async (p: Producto) => {
    try {
      const copy = await ProductosService.duplicar(p.id);
      setProductos((prev) => [copy, ...prev]);
      showSuccess(`Producto duplicado: "${copy.detalle}"`);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Error al duplicar');
    }
  };

  const handleToggleActivo = async (p: Producto) => {
    const activo = p.activo === false;
    try {
      await ProductosService.actualizar({
        id: p.id,
        detalle: p.detalle,
        marca: p.marca,
        precio: p.precio,
        activo,
      });
      setProductos((prev) => prev.map((x) => (x.id === p.id ? { ...x, activo } : x)));
      showSuccess(activo ? 'Producto publicado' : 'Producto en borrador');
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Error al actualizar estado');
    }
  };

  const handleQuickEditSave = async (data: {
    precio: number;
    stock: number | null;
    activo: boolean;
  }) => {
    if (!quickEdit) return;
    try {
      setGuardandoQuick(true);
      await ProductosService.actualizar({
        id: quickEdit.id,
        detalle: quickEdit.detalle,
        marca: quickEdit.marca,
        precio: data.precio,
        stock: data.stock,
        activo: data.activo,
      });
      setProductos((prev) =>
        prev.map((x) =>
          x.id === quickEdit.id
            ? { ...x, precio: data.precio, stock: data.stock, activo: data.activo }
            : x
        )
      );
      setQuickEdit(null);
      showSuccess('Cambios guardados');
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Error al guardar');
    } finally {
      setGuardandoQuick(false);
    }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(productos.map((p) => p.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleAbrirPrecioMasivo = () => {
    setPrecioMasivo('');
    setMostrarModalPrecioMasivo(true);
  };

  const handleAplicarPrecioMasivo = async () => {
    const valor = Number(precioMasivo.replace(',', '.').trim());
    if (Number.isNaN(valor) || valor < 0) {
      showError('Ingresá un precio válido (número mayor o igual a 0).');
      return;
    }
    const ids = Array.from(selectedIds);
    const aActualizar = productos.filter((p) => ids.includes(p.id));
    if (aActualizar.length === 0) {
      showError('No hay productos seleccionados.');
      return;
    }
    try {
      setAplicandoPrecioMasivo(true);
      for (const p of aActualizar) {
        await ProductosService.actualizar({
          id: p.id,
          detalle: p.detalle,
          marca: p.marca,
          precio: valor
        });
      }
      setProductos((prev) =>
        prev.map((p) => (ids.includes(p.id) ? { ...p, precio: valor } : p))
      );
      setSelectedIds(new Set());
      setMostrarModalPrecioMasivo(false);
      showSuccess(`Precio actualizado a ${new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(valor)} en ${aActualizar.length} producto(s).`);
    } catch (err) {
      console.error('Error al actualizar precios:', err);
      showError(err instanceof Error ? err.message : 'Error al actualizar precios');
    } finally {
      setAplicandoPrecioMasivo(false);
    }
  };

  const handleExportar = async () => {
    try {
      setExportando(true);
      const todos = await ProductosService.obtenerTodos();
      if (todos.length === 0) {
        showError('No hay productos para exportar');
        return;
      }
      exportarACSV(
        todos.map(productoParaCsvExport),
        'productos',
        PRODUCTOS_CSV_EXPORT_COLUMNS
      );
      showSuccess(`${todos.length} productos exportados (catálogo completo)`);
    } catch (err) {
      console.error('Error al exportar:', err);
      showError(err instanceof Error ? err.message : 'Error al exportar productos');
    } finally {
      setExportando(false);
    }
  };

  const handleImportarClick = () => {
    setMostrarModalImportar(true);
    setProgresoImport(null);
    setResultadoImport(null);
    // Resetear el input file
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const descargarReporteErrores = () => {
    if (!resultadoImport?.erroresDetallados?.length) return;
    const cabecera = ['fila', 'sku', 'detalle', 'motivo'].join(',');
    const filas = resultadoImport.erroresDetallados.map((e) =>
      [
        e.fila ?? '',
        e.sku ?? '',
        (e.detalle ?? '').replaceAll('"', '""'),
        (e.motivo ?? '').replaceAll('"', '""'),
      ]
        .map((v) => `"${String(v)}"`)
        .join(',')
    );
    const csv = [cabecera, ...filas].join('\n');
    const blob = new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reporte-importacion-productos-${new Date().toISOString().slice(0, 19).replaceAll(':', '-')}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleArchivoSeleccionado = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;

    // Validar extensión
    if (!archivo.name.endsWith('.csv')) {
      showError('Por favor selecciona un archivo CSV');
      return;
    }

    try {
      setImportando(true);
      setResultadoImport(null);
      const contenido = await leerArchivoCSV(archivo);
      const filas = parsearFilasProductoCsv(contenido);

      if (filas.length === 0) {
        showError('No se encontraron filas válidas en el archivo');
        return;
      }

      supabaseApiError.clearError();
      showInfo(
        `Procesando ${filas.length} filas en lotes (puede tardar 1–2 min). No cierres esta pestaña.`
      );

      const resultado = await ProductosService.importarActualizarDesdeCsv(filas, {
        crearSiNoExiste: crearNuevosEnImport,
        onProgress: (p) => setProgresoImport(p),
      });
      setResultadoImport(resultado);

      await cargarProductos();

      const partes: string[] = [];
      if (resultado.actualizados > 0) {
        partes.push(
          `${resultado.actualizados} actualizado${resultado.actualizados === 1 ? '' : 's'}`
        );
      }
      if (resultado.creados > 0) {
        partes.push(`${resultado.creados} creado${resultado.creados === 1 ? '' : 's'}`);
      }
      if (resultado.omitidos > 0) {
        partes.push(`${resultado.omitidos} omitido${resultado.omitidos === 1 ? '' : 's'}`);
      }

      if (resultado.actualizados > 0 || resultado.creados > 0) {
        showSuccess(partes.join(' · ') || 'Importación completada');
      } else {
        showError('No se actualizó ningún producto. Revisá que el CSV tenga la columna ID.');
      }

      if (resultado.errores.length > 0) {
        console.warn('Import CSV:', resultado.errores);
        const resumen = resumirErroresImportCsv(resultado.errores);
        if (resultado.errores.length <= 5) {
          showError([resumen, ...resultado.errores].filter(Boolean).join('\n'));
        } else {
          showError(`${resumen}\n(Detalle de ${resultado.errores.length} filas en consola F12)`);
        }
      }

    } catch (err) {
      console.error('Error al importar:', err);
      showError(err instanceof Error ? err.message : 'Error al importar productos');
    } finally {
      setImportando(false);
    }
  };

  return (
    <section className="min-h-full bg-[#f0f0f1] p-4 md:p-6 space-y-4">
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-normal text-[#1d2327]">Productos</h1>
          <p className="text-sm text-[#646970] mt-1">
            {productos.length} {productos.length === 1 ? 'elemento' : 'elementos'}
            {esBusqueda && busqueda.trim() ? ` (búsqueda: "${busqueda.trim()}")` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          <Link
            to={adminPaths.productosHome}
            className="inline-flex items-center rounded-sm border border-[#f97316] bg-white px-3 py-1.5 text-sm text-[#ea580c] hover:bg-orange-50"
          >
            Productos del inicio
          </Link>
          <button 
            onClick={handleExportar}
            disabled={exportando}
            className="inline-flex items-center rounded-sm border border-[#2271b1] bg-white px-3 py-1.5 text-sm text-[#2271b1] hover:bg-[#f0f6fc] disabled:opacity-50"
            title="Exportar todo el catálogo a CSV (incluye ID para actualizar después)"
          >
            {exportando ? 'Exportando…' : 'Exportar CSV'}
          </button>
          <button 
            onClick={handleImportarClick}
            className="inline-flex items-center rounded-sm border border-[#8c8f94] bg-white px-3 py-1.5 text-sm text-[#2c3338] hover:bg-[#f6f7f7]"
            title="Actualizar productos desde CSV (usá el archivo exportado con columna ID)"
          >
            Actualizar CSV
          </button>
          <button 
            onClick={handleNuevoProducto}
            className="inline-flex items-center rounded-sm bg-[#2271b1] px-4 py-1.5 text-sm font-medium text-white hover:bg-[#135e96]"
            title="Ctrl+N"
          >
            Añadir producto
          </button>
        </div>
      </header>


      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-4">
          <p className="text-sm text-red-800">{error}</p>
          <button 
            onClick={cargarProductos}
            className="mt-2 text-sm text-red-600 hover:text-red-800 font-medium"
          >
            Reintentar
          </button>
        </div>
      )}

      <div className="bg-white border border-[#c3c4c7] shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-[#c3c4c7] bg-[#f6f7f7] flex items-center justify-between gap-3">
          <input
            type="search"
            placeholder="Buscar productos..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="w-full max-w-md rounded-sm border border-[#8c8f94] px-3 py-1.5 text-sm focus:outline-none focus:border-[#2271b1] focus:ring-1 focus:ring-[#2271b1]"
          />
          {busqueda && (
            <button
              onClick={() => setBusqueda('')}
              className="text-sm text-slate-500 hover:text-slate-700"
            >
              Limpiar
            </button>
          )}
        </div>

        {selectedIds.size > 0 && (
          <div className="px-4 py-2 bg-[#f0f6fc] border-b border-[#c3c4c7] flex items-center justify-between gap-3 flex-wrap">
            <span className="text-sm font-medium text-blue-900">
              {selectedIds.size} {selectedIds.size === 1 ? 'producto seleccionado' : 'productos seleccionados'}
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={handleAbrirPrecioMasivo}
                className="inline-flex items-center rounded-lg border border-blue-300 bg-blue-100 px-3 py-1.5 text-sm font-medium text-blue-800 hover:bg-blue-200"
              >
                Cambiar precio a todos
              </button>
              <button
                onClick={() => setSelectedIds(new Set())}
                className="text-sm text-blue-700 hover:text-blue-900 font-medium"
              >
                Deseleccionar
              </button>
            </div>
          </div>
        )}
        
        <TablaProductos
          productos={productos}
          selectedIds={selectedIds}
          orden={orden}
          onOrdenChange={handleOrdenChange}
          onToggleSelect={handleToggleSelect}
          onToggleSelectAll={handleToggleSelectAll}
          onQuickEdit={setQuickEdit}
          onEliminar={handleEliminarProducto}
          onDuplicar={handleDuplicar}
          onToggleActivo={handleToggleActivo}
          cargando={cargando || cargandoBusqueda}
        />
        {hayMas && (
          <div className="px-4 py-3 border-t border-[#c3c4c7] bg-[#f6f7f7] flex justify-center">
            <button
              type="button"
              onClick={cargarMasProductos}
              disabled={cargandoMas}
              className="rounded-sm border border-[#2271b1] bg-white px-4 py-2 text-sm font-medium text-[#2271b1] hover:bg-[#f0f6fc] disabled:opacity-50"
            >
              {cargandoMas ? 'Cargando…' : esBusqueda ? `Cargar más resultados (${productos.length} mostrados)` : `Cargar más (${productos.length} mostrados)`}
            </button>
          </div>
        )}
        {esBusqueda && busqueda.trim() && !hayMas && (
          <div className="px-4 py-2 border-t border-[#c3c4c7] bg-[#f6f7f7] text-sm text-[#646970]">
            {productos.length} resultado{productos.length !== 1 ? 's' : ''} de búsqueda en todo el catálogo
          </div>
        )}
      </div>

      {quickEdit && (
        <QuickEditProducto
          producto={quickEdit}
          onGuardar={handleQuickEditSave}
          onCerrar={() => setQuickEdit(null)}
          cargando={guardandoQuick}
        />
      )}

      {/* Modal cambiar precio masivo */}
      {mostrarModalPrecioMasivo && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-semibold text-slate-900 mb-2">Cambiar precio (varios productos)</h3>
            <p className="text-sm text-slate-600 mb-4">
              Se aplicará el mismo precio a los <strong>{selectedIds.size}</strong> producto(s) seleccionado(s).
            </p>
            <div className="mb-4">
              <label className="block text-sm font-medium text-slate-700 mb-2">Nuevo precio</label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Ej: 22500 o 99.50"
                value={precioMasivo}
                onChange={(e) => setPrecioMasivo(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                autoFocus
              />
            </div>
            <div className="flex items-center justify-end gap-3">
              <button
                onClick={() => setMostrarModalPrecioMasivo(false)}
                disabled={aplicandoPrecioMasivo}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                onClick={handleAplicarPrecioMasivo}
                disabled={aplicandoPrecioMasivo || !precioMasivo.trim()}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {aplicandoPrecioMasivo ? 'Aplicando...' : 'Aplicar a todos'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal para importar CSV */}
      {mostrarModalImportar && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-semibold text-slate-900 mb-4">Actualizar productos desde CSV</h3>
            
            <div className="space-y-4 mb-6">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <p className="text-sm text-blue-900 font-medium mb-2">Cómo actualizar precios en Excel</p>
                <ol className="text-xs text-blue-700 list-decimal list-inside space-y-1">
                  <li>Pulsá <strong>Exportar CSV</strong> (incluye columna <strong>ID</strong>).</li>
                  <li>Cambiá <strong>Precio</strong> (no borres la columna ID).</li>
                  <li>Guardá como CSV y subilo acá.</li>
                </ol>
                <p className="text-xs text-blue-600 mt-3">
                  Acepta el export del sistema (<strong>IdArticulo</strong>, <strong>Descripcion</strong>,{' '}
                  <strong>PrecioVentaFinal</strong>, Stock, etc.) o el CSV de este panel (columna ID). Actualiza por
                  código/SKU; con &quot;Crear nuevos&quot; activado agrega los que no existan.
                </p>
                <p className="text-xs text-blue-600 mt-2">
                  Para <strong>solo categorías</strong> (WooCommerce: columnas <strong>SKU</strong> +{' '}
                  <strong>Categorías</strong>), subí ese CSV con «Crear nuevos» <strong>desactivado</strong>.
                </p>
              </div>

              <label className="flex items-start gap-2 text-sm text-slate-800 cursor-pointer rounded-lg border border-amber-200 bg-amber-50 p-3">
                <input
                  type="checkbox"
                  checked={crearNuevosEnImport}
                  onChange={(e) => setCrearNuevosEnImport(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  <strong>Crear productos nuevos</strong> si el IdArticulo del CSV no está en la web
                  (recomendado para el export del sistema). Desactivado = solo actualizar existentes.
                </span>
              </label>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Seleccionar archivo CSV
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv"
                  onChange={handleArchivoSeleccionado}
                  disabled={importando}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:bg-slate-50 disabled:cursor-not-allowed"
                />
                {importando && (
                  <p className="text-xs text-slate-500 mt-2">
                    Importando en lotes de 50… No cierres la pestaña (1–2 min). Si la barra naranja de arriba
                    persiste, esperá 60 s y recargá con Ctrl+Shift+R antes de reintentar.
                  </p>
                )}
                {progresoImport && (
                  <div className="mt-3 space-y-1">
                    <div className="h-2 w-full rounded bg-slate-200 overflow-hidden">
                      <div
                        className="h-full bg-[#2271b1] transition-all"
                        style={{ width: `${progresoImport.porcentaje}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-600">
                      {progresoImport.porcentaje}% · {progresoImport.procesadas}/{progresoImport.total} filas ·
                      {` ${progresoImport.actualizados} actualizados · ${progresoImport.creados} creados · ${progresoImport.omitidos} omitidos`}
                    </p>
                  </div>
                )}
                {resultadoImport && (
                  <div className="mt-3 rounded border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs text-slate-700">
                      Resultado: {resultadoImport.actualizados} actualizados · {resultadoImport.creados} creados ·{' '}
                      {resultadoImport.omitidos} omitidos.
                    </p>
                    {resultadoImport.erroresDetallados.length > 0 && (
                      <button
                        type="button"
                        onClick={descargarReporteErrores}
                        className="mt-2 text-xs text-[#2271b1] hover:underline"
                      >
                        Descargar reporte de errores ({resultadoImport.erroresDetallados.length})
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                onClick={() => setMostrarModalImportar(false)}
                disabled={importando}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      <ToastContainer toasts={toasts} onHideToast={hideToast} />
    </section>
  );
}
