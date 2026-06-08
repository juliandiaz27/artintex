import { useState, useEffect } from 'react';
import type { Cliente, ClienteInput } from '../../types/cliente';

interface FormularioClienteProps {
  cliente?: Cliente | null;
  onGuardar: (clienteData: ClienteInput) => Promise<void>;
  onCancelar: () => void;
  cargando?: boolean;
}

export function FormularioCliente({ 
  cliente, 
  onGuardar, 
  onCancelar, 
  cargando = false 
}: FormularioClienteProps) {
  const [formData, setFormData] = useState<ClienteInput>({
    codigo: '',
    razon_social: '',
    nombre: '',
    telefono: '',
    direccion: '',
    localidad: '',
    numero_cliente: ''
  });

  const [errores, setErrores] = useState<Record<string, string>>({});

  useEffect(() => {
    if (cliente) {
      setFormData({
        codigo: cliente.codigo || '',
        razon_social: cliente.razon_social,
        nombre: cliente.nombre || '',
        telefono: cliente.telefono || '',
        direccion: cliente.direccion || '',
        localidad: cliente.localidad || '',
        numero_cliente: cliente.numero_cliente || ''
      });
    }
  }, [cliente]);

  const validarFormulario = (): boolean => {
    const nuevosErrores: Record<string, string> = {};

    if (!formData.codigo?.trim()) {
      nuevosErrores.codigo = 'El código es obligatorio';
    }

    if (!formData.razon_social.trim()) {
      nuevosErrores.razon_social = 'La razón social es obligatoria';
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
      console.error('Error al guardar cliente:', error);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    
    // Limpiar error del campo cuando el usuario empiece a escribir
    if (errores[name]) {
      setErrores(prev => ({ ...prev, [name]: '' }));
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-lg font-semibold text-slate-900">
            {cliente ? 'Editar Cliente' : 'Nuevo Cliente'}
          </h3>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="codigo" className="block text-sm font-medium text-slate-700 mb-1">
                Código *
              </label>
              <input
                type="text"
                id="codigo"
                name="codigo"
                value={formData.codigo || ''}
                onChange={handleChange}
                className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 ${
                  errores.codigo ? 'border-red-300' : 'border-slate-300'
                }`}
                placeholder="Ej: C-001"
              />
              {errores.codigo && (
                <p className="mt-1 text-xs text-red-600">{errores.codigo}</p>
              )}
            </div>

            <div>
              <label htmlFor="razon_social" className="block text-sm font-medium text-slate-700 mb-1">
                Razón Social *
              </label>
              <input
                type="text"
                id="razon_social"
                name="razon_social"
                value={formData.razon_social}
                onChange={handleChange}
                className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 ${
                  errores.razon_social ? 'border-red-300' : 'border-slate-300'
                }`}
                placeholder="Ej: Distribuidora San Martín S.R.L."
              />
              {errores.razon_social && (
                <p className="mt-1 text-xs text-red-600">{errores.razon_social}</p>
              )}
            </div>

            <div>
              <label htmlFor="nombre" className="block text-sm font-medium text-slate-700 mb-1">
                Nombre del Cliente
              </label>
              <input
                type="text"
                id="nombre"
                name="nombre"
                value={formData.nombre}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                placeholder="Juan Pérez"
              />
            </div>

            <div>
              <label htmlFor="telefono" className="block text-sm font-medium text-slate-700 mb-1">
                Teléfono
              </label>
              <input
                type="text"
                id="telefono"
                name="telefono"
                value={formData.telefono}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                placeholder="11-1234-5678"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="direccion" className="block text-sm font-medium text-slate-700 mb-1">
                Dirección
              </label>
              <input
                type="text"
                id="direccion"
                name="direccion"
                value={formData.direccion}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                placeholder="Av. San Martín 1234"
              />
            </div>

            <div>
              <label htmlFor="localidad" className="block text-sm font-medium text-slate-700 mb-1">
                Localidad
              </label>
              <input
                type="text"
                id="localidad"
                name="localidad"
                value={formData.localidad}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                placeholder="Buenos Aires"
              />
            </div>

            <div>
              <label htmlFor="numero_cliente" className="block text-sm font-medium text-slate-700 mb-1">
                N° Cliente (días)
              </label>
              <input
                type="text"
                id="numero_cliente"
                name="numero_cliente"
                value={formData.numero_cliente || ''}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                placeholder="Ej: 1000 (lunes), 2000 (martes), 3000 (miércoles)"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onCancelar}
              disabled={cargando}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={cargando}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 flex items-center gap-2"
            >
              {cargando && (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              )}
              {cliente ? 'Actualizar' : 'Crear'} Cliente
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
