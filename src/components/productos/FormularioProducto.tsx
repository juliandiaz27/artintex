import { useState, useEffect, useRef } from 'react';
import type { Producto, ProductoInput } from '../../types/producto';

interface FormularioProductoProps {
  producto?: Producto | null;
  onGuardar: (productoData: ProductoInput) => Promise<void>;
  onCancelar: () => void;
  cargando?: boolean;
}

// Marcas comunes para autocompletar
const MARCAS_COMUNES = [
  'Bosch', 'DeWalt', 'Makita', 'Stanley', 'Tramontina', 'Bahco',
  'Irwin', 'Black+Decker', 'Milwaukee', 'Ingco', 'Total',
  'Gamma', 'Crossmaster', 'Klaukol', 'Poximix'
];

export function FormularioProducto({ 
  producto, 
  onGuardar, 
  onCancelar, 
  cargando = false 
}: FormularioProductoProps) {
  const [formData, setFormData] = useState<ProductoInput>({
    detalle: '',
    marca: '',
    precio: 0
  });

  const [errores, setErrores] = useState<Record<string, string>>({});
  const [marcasFiltradas, setMarcasFiltradas] = useState<string[]>([]);
  const [mostrarSugerenciasMarca, setMostrarSugerenciasMarca] = useState(false);
  const detalleRef = useRef<HTMLInputElement>(null);
  const marcaRef = useRef<HTMLInputElement>(null);
  const precioRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (producto) {
      setFormData({
        detalle: producto.detalle,
        marca: producto.marca || '',
        precio: producto.precio
      });
    } else {
      // Si es nuevo producto, limpiar y enfocar en detalle
      setFormData({
        detalle: '',
        marca: '',
        precio: 0
      });
      setTimeout(() => detalleRef.current?.focus(), 100);
    }
  }, [producto]);

  // Autocompletar marcas
  useEffect(() => {
    if (formData.marca.length >= 2) {
      const filtradas = MARCAS_COMUNES.filter(marca =>
        marca.toLowerCase().includes(formData.marca.toLowerCase())
      );
      setMarcasFiltradas(filtradas);
      setMostrarSugerenciasMarca(filtradas.length > 0);
    } else {
      setMarcasFiltradas([]);
      setMostrarSugerenciasMarca(false);
    }
  }, [formData.marca]);

  // Manejar teclas especiales
  const handleKeyDown = (e: React.KeyboardEvent, field: string) => {
    // Enter para guardar (excepto cuando hay sugerencias de marca visibles)
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      // Si hay sugerencias de marca visibles, no guardar (dejar que el usuario seleccione)
      if (field === 'marca' && mostrarSugerenciasMarca && marcasFiltradas.length > 0) {
        return; // No hacer nada, dejar que el usuario seleccione una sugerencia
      }
      // En cualquier otro caso, guardar
      handleSubmit(e as any);
    }
    
    // Esc para cancelar
    if (e.key === 'Escape') {
      onCancelar();
    }
    
    // Flechas arriba/abajo para navegar sugerencias de marca
    if (field === 'marca' && mostrarSugerenciasMarca) {
      // Esto se puede mejorar más adelante con navegación por teclado en sugerencias
    }
  };

  const validarFormulario = (): boolean => {
    const nuevosErrores: Record<string, string> = {};

    if (!formData.detalle.trim()) {
      nuevosErrores.detalle = 'El detalle es obligatorio';
    }

    if (formData.precio < 0) {
      nuevosErrores.precio = 'El precio no puede ser negativo';
    }

    if (formData.precio === 0) {
      nuevosErrores.precio = 'El precio debe ser mayor a 0';
    }

    setErrores(nuevosErrores);
    return Object.keys(nuevosErrores).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validarFormulario()) {
      return;
    }

    try {
      await onGuardar(formData);
    } catch (error) {
      console.error('Error al guardar producto:', error);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    
    if (name === 'precio') {
      setFormData(prev => ({ ...prev, [name]: parseFloat(value) || 0 }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
    
    // Limpiar error del campo cuando el usuario empiece a escribir
    if (errores[name]) {
      setErrores(prev => ({ ...prev, [name]: '' }));
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-lg font-semibold text-slate-900">
            {producto ? 'Editar Producto' : 'Nuevo Producto'}
          </h3>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label htmlFor="detalle" className="block text-sm font-medium text-slate-700 mb-1">
              Detalle del Producto *
            </label>
            <input
              ref={detalleRef}
              type="text"
              id="detalle"
              name="detalle"
              value={formData.detalle}
              onChange={handleChange}
              onKeyDown={(e) => handleKeyDown(e, 'detalle')}
              autoFocus={!producto}
              className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 ${
                errores.detalle ? 'border-red-300' : 'border-slate-300'
              }`}
              placeholder="Ej: Cuaderno Tapa Dura A4"
            />
            {errores.detalle && (
              <p className="mt-1 text-xs text-red-600">{errores.detalle}</p>
            )}
          </div>

          <div className="relative">
            <label htmlFor="marca" className="block text-sm font-medium text-slate-700 mb-1">
              Marca
            </label>
            <input
              ref={marcaRef}
              type="text"
              id="marca"
              name="marca"
              value={formData.marca}
              onChange={handleChange}
              onKeyDown={(e) => handleKeyDown(e, 'marca')}
              onFocus={() => {
                if (formData.marca.length >= 2 && marcasFiltradas.length > 0) {
                  setMostrarSugerenciasMarca(true);
                }
              }}
              onBlur={() => {
                // Delay para permitir clicks en sugerencias
                setTimeout(() => setMostrarSugerenciasMarca(false), 200);
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              placeholder="Escribe para ver sugerencias..."
            />
            
            {/* Sugerencias de marcas */}
            {mostrarSugerenciasMarca && marcasFiltradas.length > 0 && (
              <div className="absolute z-10 w-full mt-1 bg-white border border-slate-300 rounded-lg shadow-lg max-h-40 overflow-y-auto">
                {marcasFiltradas.map((marca, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => {
                      setFormData(prev => ({ ...prev, marca }));
                      setMostrarSugerenciasMarca(false);
                      precioRef.current?.focus();
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-slate-50 border-b border-slate-100 last:border-b-0 text-sm"
                  >
                    {marca}
                  </button>
                ))}
              </div>
            )}
            
            <p className="mt-1 text-xs text-slate-500">
              Marca del producto (opcional) - Presiona Enter para continuar
            </p>
          </div>

          <div>
            <label htmlFor="precio" className="block text-sm font-medium text-slate-700 mb-1">
              Precio *
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-500 text-sm">
                $
              </span>
              <input
                ref={precioRef}
                type="number"
                id="precio"
                name="precio"
                value={formData.precio}
                onChange={handleChange}
                onKeyDown={(e) => handleKeyDown(e, 'precio')}
                min="0"
                step="0.01"
                className={`w-full rounded-lg border pl-8 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 ${
                  errores.precio ? 'border-red-300' : 'border-slate-300'
                }`}
                placeholder="0.00"
              />
            </div>
            {errores.precio && (
              <p className="mt-1 text-xs text-red-600">{errores.precio}</p>
            )}
            <p className="mt-1 text-xs text-slate-500">
              Precio de venta del producto
            </p>
          </div>

          {/* Vista previa del precio formateado */}
          {formData.precio > 0 && (
            <div className="bg-slate-50 rounded-lg p-3">
              <div className="text-sm text-slate-600">
                <strong>Precio formateado: </strong>
                <span className="text-lg font-semibold text-slate-900">
                  {new Intl.NumberFormat('es-AR', {
                    style: 'currency',
                    currency: 'ARS'
                  }).format(formData.precio)}
                </span>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-slate-200">
            <div className="text-xs text-slate-500">
              💡 <strong>Atajos:</strong> Enter para guardar • Esc para cancelar
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onCancelar}
                disabled={cargando}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50"
              >
                Cancelar (Esc)
              </button>
              <button
                type="submit"
                disabled={cargando}
                className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 flex items-center gap-2"
              >
                {cargando && (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                )}
                {producto ? 'Actualizar' : 'Crear'} Producto (Enter)
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
