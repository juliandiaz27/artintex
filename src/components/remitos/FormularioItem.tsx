import { useState, useEffect } from 'react';
import { ProductosService } from '../../services/productosService';
import { getCache } from '../../utils/offlineStore';
import type { RemitoItem } from '../../types/remito';
import type { Producto } from '../../types/producto';

interface FormularioItemProps {
  item?: RemitoItem | null;
  onGuardar: (item: RemitoItem) => void;
  onGuardarMultiples?: (items: RemitoItem[]) => void;
  onCancelar: () => void;
  cargando?: boolean;
  modoMultiples?: boolean; // Si es true, permite agregar múltiples items
}

/** Estado del formulario: cantidad como string para permitir campo vacío hasta validar */
type FormItemState = Omit<RemitoItem, 'cantidad'> & { cantidad: string };

const formInitialState: FormItemState = {
  codigo: '',
  detalle: '',
  cantidad: '',
  precio: 0,
  descuento: 0,
  total: 0
};

export function FormularioItem({ 
  item, 
  onGuardar, 
  onGuardarMultiples,
  onCancelar, 
  cargando = false,
  modoMultiples = false 
}: FormularioItemProps) {
  const [formData, setFormData] = useState<FormItemState>(formInitialState);

  const [productos, setProductos] = useState<Producto[]>([]);
  const [productosFiltrados, setProductosFiltrados] = useState<Producto[]>([]);
  const [busquedaProducto, setBusquedaProducto] = useState('');
  const [productoSeleccionadoId, setProductoSeleccionadoId] = useState<string>('');
  const [cargandoProductos, setCargandoProductos] = useState(false);
  const [errores, setErrores] = useState<Record<string, string>>({});
  
  // Estados para el buscador mejorado
  const [mostrarSugerenciasProducto, setMostrarSugerenciasProducto] = useState(false);
  const [productoSeleccionadoIndex, setProductoSeleccionadoIndex] = useState(-1);
  
  // Lista de items agregados en esta sesión (solo para modo múltiples)
  const [itemsAgregados, setItemsAgregados] = useState<RemitoItem[]>([]);

  // Cargar productos al montar el componente
  useEffect(() => {
    cargarProductos();
  }, []);

  useEffect(() => {
    if (item) {
      setFormData({
        ...item,
        cantidad: item.cantidad === 0 ? '' : String(item.cantidad)
      });
      // Buscar el producto por detalle para establecer la búsqueda
      const productoEncontrado = productos.find(p => p.detalle === item.detalle);
      if (productoEncontrado) {
        setProductoSeleccionadoId(productoEncontrado.id);
        setBusquedaProducto(item.detalle);
      } else {
        setProductoSeleccionadoId('');
        setBusquedaProducto(item.detalle || '');
      }
    } else {
      setFormData(formInitialState);
      setProductoSeleccionadoId('');
      setBusquedaProducto('');
      setMostrarSugerenciasProducto(false);
      setProductoSeleccionadoIndex(-1);
    }
  }, [item, productos]);

  // Calcular total cuando cambien cantidad, precio o descuento (cantidad puede ser string vacío)
  useEffect(() => {
    const cant = Number(formData.cantidad) || 0;
    const subtotal = cant * formData.precio;
    const descuentoMonto = subtotal * (formData.descuento / 100);
    const total = subtotal - descuentoMonto;
    
    setFormData(prev => ({ ...prev, total }));
  }, [formData.cantidad, formData.precio, formData.descuento]);

  const cargarProductos = async () => {
    try {
      setCargandoProductos(true);
      const todosLosProductos = await ProductosService.obtenerTodos();
      setProductos(todosLosProductos);
      setProductosFiltrados(todosLosProductos);
    } catch (error) {
      if (!navigator.onLine) {
        const cached = await getCache<Producto[]>('productos');
        if (cached?.length) {
          setProductos(cached);
          setProductosFiltrados(cached);
        }
      } else {
        console.error('Error al cargar productos:', error);
      }
    } finally {
      setCargandoProductos(false);
    }
  };

  // Filtrar productos cuando cambie la búsqueda
  useEffect(() => {
    if (busquedaProducto.trim() === '') {
      setProductosFiltrados(productos);
      setMostrarSugerenciasProducto(false);
    } else {
      const termino = busquedaProducto.toLowerCase();
      const filtrados = productos.filter(p => 
        p.detalle.toLowerCase().includes(termino) ||
        (p.marca && p.marca.toLowerCase().includes(termino))
      );
      setProductosFiltrados(filtrados);
      setMostrarSugerenciasProducto(filtrados.length > 0);
      setProductoSeleccionadoIndex(-1);
    }
  }, [busquedaProducto, productos]);

  const handleSeleccionarProducto = (producto: Producto) => {
    setFormData(prev => ({
      ...prev,
      codigo: producto.marca || '',
      detalle: producto.detalle,
      precio: producto.precio
    }));
    setProductoSeleccionadoId(producto.id);
    setBusquedaProducto(producto.detalle);
    setMostrarSugerenciasProducto(false);
    setProductoSeleccionadoIndex(-1);
  };

  const validarFormulario = (): boolean => {
    const nuevosErrores: Record<string, string> = {};

    if (!formData.detalle.trim()) {
      nuevosErrores.detalle = 'El detalle es obligatorio';
    }

    const cantNum = Number(formData.cantidad);
    if (formData.cantidad === '' || formData.cantidad === undefined || isNaN(cantNum) || cantNum <= 0) {
      nuevosErrores.cantidad = 'La cantidad debe ser mayor a 0';
    }

    if (formData.precio < 0) {
      nuevosErrores.precio = 'El precio no puede ser negativo';
    }

    if (formData.descuento < 0 || formData.descuento > 100) {
      nuevosErrores.descuento = 'El descuento debe estar entre 0 y 100%';
    }

    setErrores(nuevosErrores);
    return Object.keys(nuevosErrores).length === 0;
  };

  const limpiarFormulario = () => {
    setFormData(formInitialState);
    setProductoSeleccionadoId('');
    setBusquedaProducto('');
    setErrores({});
  };

  const handleAgregarYContinuar = () => {
    if (!validarFormulario()) {
      return;
    }
    const cantidadNum = Number(formData.cantidad) || 0;
    const itemParaAgregar: RemitoItem = { ...formData, cantidad: cantidadNum, total: formData.total };
    setItemsAgregados(prev => [...prev, itemParaAgregar]);
    limpiarFormulario();
  };

  const handleEliminarItemAgregado = (index: number) => {
    setItemsAgregados(prev => prev.filter((_, i) => i !== index));
  };

  const handleFinalizar = () => {
    if (itemsAgregados.length > 0 && onGuardarMultiples) {
      onGuardarMultiples(itemsAgregados);
    } else {
      onCancelar();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validarFormulario()) {
      return;
    }

    const cantidadNum = Number(formData.cantidad) || 0;
    const itemParaGuardar: RemitoItem = {
      ...formData,
      cantidad: cantidadNum,
      total: formData.total
    };

    // Si estamos en modo edición o no es modo múltiples, comportamiento normal
    if (item || !modoMultiples) {
      onGuardar(itemParaGuardar);
    } else {
      // Si es modo múltiples y no hay item, agregar y continuar
      handleAgregarYContinuar();
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    
    if (name === 'cantidad') {
      setFormData(prev => ({ ...prev, cantidad: value }));
    } else if (name === 'precio' || name === 'descuento') {
      setFormData(prev => ({ ...prev, [name]: parseFloat(value) || 0 }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
    
    // Limpiar error del campo
    if (errores[name]) {
      setErrores(prev => ({ ...prev, [name]: '' }));
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-slate-900">
            {item ? 'Editar Item' : modoMultiples ? 'Agregar Múltiples Items' : 'Agregar Item'}
          </h3>
          {modoMultiples && itemsAgregados.length > 0 && (
            <span className="text-sm text-slate-600 bg-blue-50 px-3 py-1 rounded-full">
              {itemsAgregados.length} {itemsAgregados.length === 1 ? 'item agregado' : 'items agregados'}
            </span>
          )}
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Búsqueda mejorada de producto */}
          <div className="space-y-2">
            <label htmlFor="busqueda-producto" className="block text-sm font-medium text-slate-700">
              Buscar Producto
            </label>
            
            <div className="relative">
              {/* Campo de búsqueda */}
              <input
                type="text"
                id="busqueda-producto"
                name="producto-busqueda-item"
                autoComplete="off"
                value={busquedaProducto}
                onChange={(e) => {
                  const valor = e.target.value;
                  setBusquedaProducto(valor);
                  setProductoSeleccionadoIndex(-1);
                  // Si se borra la búsqueda, limpiar también los datos del producto
                  if (valor.length === 0) {
                    setFormData(prev => ({
                      ...prev,
                      codigo: '',
                      detalle: '',
                      precio: 0
                    }));
                    setProductoSeleccionadoId('');
                  }
                }}
                onFocus={() => {
                  // Mostrar sugerencias si hay texto y productos
                  if (busquedaProducto.length >= 1 && productosFiltrados.length > 0) {
                    setMostrarSugerenciasProducto(true);
                  }
                }}
                onBlur={() => {
                  // Cerrar sugerencias cuando pierde el foco (con un pequeño delay para permitir clicks)
                  setTimeout(() => {
                    setMostrarSugerenciasProducto(false);
                  }, 200);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown' && productosFiltrados.length > 0) {
                    e.preventDefault();
                    setMostrarSugerenciasProducto(true);
                    setProductoSeleccionadoIndex(prev => 
                      prev < productosFiltrados.length - 1 ? prev + 1 : prev
                    );
                  } else if (e.key === 'ArrowUp' && productosFiltrados.length > 0) {
                    e.preventDefault();
                    setProductoSeleccionadoIndex(prev => prev > 0 ? prev - 1 : -1);
                  } else if (e.key === 'Enter' && productoSeleccionadoIndex >= 0 && productosFiltrados[productoSeleccionadoIndex]) {
                    e.preventDefault();
                    handleSeleccionarProducto(productosFiltrados[productoSeleccionadoIndex]);
                  } else if (e.key === 'Enter' && productosFiltrados.length === 1) {
                    e.preventDefault();
                    handleSeleccionarProducto(productosFiltrados[0]);
                  } else if (e.key === 'Escape') {
                    setMostrarSugerenciasProducto(false);
                    setProductoSeleccionadoIndex(-1);
                  }
                }}
                placeholder="Escribe para buscar producto por nombre o marca..."
                disabled={cargandoProductos}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:bg-slate-50 disabled:cursor-not-allowed"
              />
              
              {/* Sugerencias de productos */}
              {mostrarSugerenciasProducto && productosFiltrados.length > 0 && (
                <div className="absolute z-[100] w-full mt-1 bg-white border border-slate-300 rounded-lg shadow-lg max-h-72 overflow-y-auto">
                  {productosFiltrados.map((producto, index) => (
                    <button
                      key={producto.id}
                      type="button"
                      onClick={() => handleSeleccionarProducto(producto)}
                      onMouseEnter={() => setProductoSeleccionadoIndex(index)}
                      className={`w-full px-3 py-2 text-left border-b border-slate-100 last:border-b-0 ${
                        index === productoSeleccionadoIndex 
                          ? 'bg-blue-50 hover:bg-blue-100' 
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="font-medium text-slate-900">{producto.detalle}</div>
                      <div className="text-xs text-slate-600 flex items-center gap-2">
                        {producto.marca && <span>{producto.marca}</span>}
                        <span className="font-semibold text-slate-900">
                          ${producto.precio.toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
              
              {cargandoProductos && (
                <p className="mt-1 text-xs text-slate-500">Cargando productos...</p>
              )}
              {busquedaProducto.trim() !== '' && productosFiltrados.length === 0 && !cargandoProductos && (
                <p className="mt-1 text-xs text-slate-500">No se encontraron productos</p>
              )}
              {busquedaProducto.trim() !== '' && productosFiltrados.length > 0 && (
                <p className="mt-1 text-xs text-slate-500">
                  {productosFiltrados.length} {productosFiltrados.length === 1 ? 'producto encontrado' : 'productos encontrados'}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="codigo" className="block text-sm font-medium text-slate-700 mb-1">
                Marca
              </label>
              <input
                type="text"
                id="codigo"
                name="codigo"
                value={formData.codigo}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                placeholder="Marca del producto"
              />
            </div>

            <div>
              <label htmlFor="cantidad" className="block text-sm font-medium text-slate-700 mb-1">
                Cantidad *
              </label>
              <input
                type="number"
                id="cantidad"
                name="cantidad"
                value={formData.cantidad}
                onChange={handleChange}
                onWheel={(e) => e.currentTarget.blur()}
                min="0.01"
                step="0.01"
                placeholder="Ej: 2"
                className={`input-cantidad w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 ${
                  errores.cantidad ? 'border-red-300' : 'border-slate-300'
                }`}
              />
              {errores.cantidad && (
                <p className="mt-1 text-xs text-red-600">{errores.cantidad}</p>
              )}
            </div>

            <div className="md:col-span-2">
              <label htmlFor="detalle" className="block text-sm font-medium text-slate-700 mb-1">
                Detalle *
              </label>
              <input
                type="text"
                id="detalle"
                name="detalle"
                value={formData.detalle}
                onChange={handleChange}
                className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 ${
                  errores.detalle ? 'border-red-300' : 'border-slate-300'
                }`}
                placeholder="Descripción del producto"
              />
              {errores.detalle && (
                <p className="mt-1 text-xs text-red-600">{errores.detalle}</p>
              )}
            </div>

            <div>
              <label htmlFor="precio" className="block text-sm font-medium text-slate-700 mb-1">
                Precio Unitario *
              </label>
              <input
                type="number"
                id="precio"
                name="precio"
                value={formData.precio}
                onChange={handleChange}
                min="0"
                step="0.01"
                className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 ${
                  errores.precio ? 'border-red-300' : 'border-slate-300'
                }`}
              />
              {errores.precio && (
                <p className="mt-1 text-xs text-red-600">{errores.precio}</p>
              )}
            </div>

            <div>
              <label htmlFor="descuento" className="block text-sm font-medium text-slate-700 mb-1">
                Descuento %
              </label>
              <input
                type="number"
                id="descuento"
                name="descuento"
                value={formData.descuento}
                onChange={handleChange}
                min="0"
                max="100"
                step="0.01"
                className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 ${
                  errores.descuento ? 'border-red-300' : 'border-slate-300'
                }`}
              />
              {errores.descuento && (
                <p className="mt-1 text-xs text-red-600">{errores.descuento}</p>
              )}
            </div>

            <div className="md:col-span-2 bg-slate-50 rounded-lg p-3">
              <div className="text-sm text-slate-600">
                <strong>Total calculado: </strong>
                <span className="text-lg font-semibold text-slate-900">
                  ${formData.total.toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          </div>

          {/* Lista de items agregados (solo en modo múltiples) */}
          {modoMultiples && itemsAgregados.length > 0 && (
            <div className="border-t border-slate-200 pt-4">
              <h4 className="text-sm font-semibold text-slate-900 mb-3">Items agregados en esta sesión:</h4>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {itemsAgregados.map((itemAgregado, index) => (
                  <div 
                    key={index} 
                    className="flex items-center justify-between bg-slate-50 rounded-lg p-3 border border-slate-200"
                  >
                    <div className="flex-1">
                      <div className="text-sm font-medium text-slate-900">{itemAgregado.detalle}</div>
                      <div className="text-xs text-slate-600">
                        Cant: {itemAgregado.cantidad} × ${itemAgregado.precio.toLocaleString('es-AR')}
                        {itemAgregado.descuento > 0 && ` - ${itemAgregado.descuento}% desc.`}
                        {' '}→ ${itemAgregado.total.toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleEliminarItemAgregado(index)}
                      className="ml-3 text-red-600 hover:text-red-800 text-sm font-medium"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={item || !modoMultiples ? onCancelar : handleFinalizar}
              disabled={cargando}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50"
            >
              {item || !modoMultiples ? 'Cancelar' : 'Finalizar'}
            </button>

            <button
              type="submit"
              disabled={cargando}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 flex items-center gap-2"
            >
              {cargando && (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              )}
              {item ? 'Actualizar' : modoMultiples ? 'Agregar y Continuar' : 'Agregar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
