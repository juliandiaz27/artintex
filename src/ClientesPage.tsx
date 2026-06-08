import { useState, useEffect, useRef } from 'react';
import { ClientesService } from './services/clientesService';
import { getCache } from './utils/offlineStore';
import { TablaClientes } from './components/clientes/TablaClientes';
import { FormularioCliente } from './components/clientes/FormularioCliente';
import { ToastContainer } from './components/ui/ToastContainer';
import { useToast } from './hooks/useToast';
import { exportarACSV, leerArchivoCSV, parsearCSV } from './utils/csvUtils';
import type { Cliente, ClienteInput } from './types/cliente';

export function ClientesPage() {
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [clientesFiltrados, setClientesFiltrados] = useState<Cliente[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState('');
  
  // Estados para el formulario
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [clienteEditando, setClienteEditando] = useState<Cliente | null>(null);
  const [guardando, setGuardando] = useState(false);
  
  // Estados para importar/exportar
  const [importando, setImportando] = useState(false);
  const [mostrarModalImportar, setMostrarModalImportar] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Hook para notificaciones
  const { toasts, hideToast, showSuccess, showError } = useToast();

  // Cargar clientes al montar el componente
  useEffect(() => {
    cargarClientes();
  }, []);

  // Filtrar clientes cuando cambie la búsqueda
  useEffect(() => {
    if (!busqueda.trim()) {
      setClientesFiltrados(clientes);
    } else {
      const termino = busqueda.toLowerCase();
      const filtrados = clientes.filter(cliente =>
        (cliente.codigo || '').toLowerCase().includes(termino) ||
        (cliente.razon_social || '').toLowerCase().includes(termino) ||
        (cliente.nombre || '').toLowerCase().includes(termino) ||
        (cliente.localidad || '').toLowerCase().includes(termino)
      );
      setClientesFiltrados(filtrados);
    }
  }, [clientes, busqueda]);

  const cargarClientes = async () => {
    try {
      setCargando(true);
      setError(null);
      const data = await ClientesService.obtenerTodos();
      setClientes(data);
    } catch (err) {
      if (!navigator.onLine) {
        const cached = await getCache<Cliente[]>('clientes');
        if (cached?.length) {
          setClientes(cached);
          setError(null);
          showSuccess('Sin conexión: mostrando clientes en caché');
        } else {
          setError('Sin conexión y sin datos en caché. Conectate y abrí el Dashboard para cargar clientes.');
          showError('Sin conexión. No hay clientes en caché.');
        }
      } else {
        const errorMessage = err instanceof Error ? err.message : 'Error al cargar clientes';
        setError(errorMessage);
        showError(errorMessage);
      }
    } finally {
      setCargando(false);
    }
  };

  const handleNuevoCliente = () => {
    setClienteEditando(null);
    setMostrarFormulario(true);
  };

  const handleEditarCliente = (cliente: Cliente) => {
    setClienteEditando(cliente);
    setMostrarFormulario(true);
  };

  const handleGuardarCliente = async (clienteData: ClienteInput) => {
    try {
      setGuardando(true);
      
      if (clienteEditando) {
        // Actualizar cliente existente
        const clienteActualizado = await ClientesService.actualizar({
          id: clienteEditando.id,
          ...clienteData
        });
        setClientes(prev =>
          prev.map(c => c.id === clienteEditando.id ? clienteActualizado : c)
        );
        setBusqueda('');
        showSuccess(`Cliente "${clienteActualizado.razon_social || clienteActualizado.nombre || 'actualizado'}" actualizado correctamente`);
      } else {
        // Crear nuevo cliente
        const nuevoCliente = await ClientesService.crear(clienteData);
        setClientes(prev => [nuevoCliente, ...prev]);
        showSuccess(`Cliente "${nuevoCliente.razon_social}" creado correctamente`);
      }
      
      setMostrarFormulario(false);
      setClienteEditando(null);
    } catch (err) {
      console.error('Error al guardar cliente:', err);
      const errorMessage = err instanceof Error ? err.message : 'Error al guardar cliente';
      showError(errorMessage);
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminarCliente = async (id: string) => {
    try {
      const cliente = clientes.find(c => c.id === id);
      await ClientesService.eliminar(id);
      setClientes(prev => prev.filter(c => c.id !== id));
      showSuccess(`Cliente "${cliente?.razon_social || 'desconocido'}" eliminado correctamente`);
    } catch (err) {
      console.error('Error al eliminar cliente:', err);
      const errorMessage = err instanceof Error ? err.message : 'Error al eliminar cliente';
      showError(errorMessage);
    }
  };

  const handleCancelarFormulario = () => {
    setMostrarFormulario(false);
    setClienteEditando(null);
  };

  const handleExportar = () => {
    try {
      exportarACSV(
        clientes,
        'clientes',
        [
          { key: 'codigo', header: 'Código' },
          { key: 'razon_social', header: 'Razón Social' },
          { key: 'nombre', header: 'Nombre' },
          { key: 'telefono', header: 'Teléfono' },
          { key: 'direccion', header: 'Dirección' },
          { key: 'localidad', header: 'Localidad' }
        ]
      );
      showSuccess('Clientes exportados correctamente');
    } catch (err) {
      console.error('Error al exportar:', err);
      showError(err instanceof Error ? err.message : 'Error al exportar clientes');
    }
  };

  const handleImportarClick = () => {
    setMostrarModalImportar(true);
    // Resetear el input file
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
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
      const contenido = await leerArchivoCSV(archivo);
      
      // Parsear CSV
      const clientesImportados = parsearCSV<ClienteInput>(
        contenido,
        [
          { csvHeader: 'Código', key: 'codigo', required: false },
          { csvHeader: 'Razón Social', key: 'razon_social', required: true },
          { csvHeader: 'Nombre', key: 'nombre', required: false },
          { csvHeader: 'Teléfono', key: 'telefono', required: false },
          { csvHeader: 'Dirección', key: 'direccion', required: false },
          { csvHeader: 'Localidad', key: 'localidad', required: false }
        ]
      );

      if (clientesImportados.length === 0) {
        showError('No se encontraron clientes válidos en el archivo');
        return;
      }

      // Validar datos
      const errores: string[] = [];
      clientesImportados.forEach((cliente, index) => {
        if (!cliente.razon_social || cliente.razon_social.trim() === '') {
          errores.push(`Fila ${index + 2}: La razón social es obligatoria`);
        }
      });

      if (errores.length > 0 && clientesImportados.length === errores.length) {
        showError(`Errores en el archivo:\n${errores.slice(0, 5).join('\n')}${errores.length > 5 ? `\n... y ${errores.length - 5} errores más` : ''}`);
        return;
      }

      // Importar clientes
      let importados = 0;
      let erroresImportacion = 0;

      for (const cliente of clientesImportados) {
        try {
          await ClientesService.crear(cliente);
          importados++;
        } catch (err) {
          console.error('Error al importar cliente:', err);
          erroresImportacion++;
        }
      }

      // Recargar clientes
      await cargarClientes();

      if (erroresImportacion === 0) {
        showSuccess(`${importados} ${importados === 1 ? 'cliente importado' : 'clientes importados'} correctamente`);
      } else {
        showError(`${importados} importados, ${erroresImportacion} con errores`);
      }

      setMostrarModalImportar(false);
    } catch (err) {
      console.error('Error al importar:', err);
      showError(err instanceof Error ? err.message : 'Error al importar clientes');
    } finally {
      setImportando(false);
    }
  };

  return (
    <section className="space-y-4">
      <header className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Clientes</h2>
          <p className="text-sm text-slate-600">
            Gestión de clientes de Artintex.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={handleExportar}
            disabled={clientes.length === 0}
            className="inline-flex items-center rounded-lg border border-blue-300 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-100 disabled:opacity-50 disabled:cursor-not-allowed"
            title="Exportar clientes a CSV"
          >
            📥 Exportar CSV
          </button>
          <button 
            onClick={handleImportarClick}
            className="inline-flex items-center rounded-lg border border-green-300 bg-green-50 px-4 py-2 text-sm font-medium text-green-700 hover:bg-green-100"
            title="Importar clientes desde CSV"
          >
            📤 Importar CSV
          </button>
          <button 
            onClick={handleNuevoCliente}
            className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            + Nuevo cliente
          </button>
        </div>
      </header>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-4">
          <p className="text-sm text-red-800">{error}</p>
          <button 
            onClick={cargarClientes}
            className="mt-2 text-sm text-red-600 hover:text-red-800 font-medium"
          >
            Reintentar
          </button>
        </div>
      )}

      <div className="rounded-xl bg-white shadow-sm border overflow-hidden">
        <div className="px-4 py-3 border-b flex items-center justify-between gap-3">
          <input
            type="search"
            placeholder="Buscar por código, razón social, nombre, localidad..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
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
        
        <TablaClientes
          clientes={clientesFiltrados}
          onEditar={handleEditarCliente}
          onEliminar={handleEliminarCliente}
          cargando={cargando}
        />
      </div>

      {mostrarFormulario && (
        <FormularioCliente
          cliente={clienteEditando}
          onGuardar={handleGuardarCliente}
          onCancelar={handleCancelarFormulario}
          cargando={guardando}
        />
      )}

      {/* Modal para importar CSV */}
      {mostrarModalImportar && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-semibold text-slate-900 mb-4">Importar Clientes desde CSV</h3>
            
            <div className="space-y-4 mb-6">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <p className="text-sm text-blue-900 font-medium mb-2">Formato del archivo CSV:</p>
                <p className="text-xs text-blue-700 mb-2">El archivo debe tener las siguientes columnas:</p>
                <ul className="text-xs text-blue-700 list-disc list-inside space-y-1">
                  <li><strong>Razón Social</strong> (obligatorio)</li>
                  <li><strong>Nombre</strong> (opcional)</li>
                  <li><strong>Teléfono</strong> (opcional)</li>
                  <li><strong>Dirección</strong> (opcional)</li>
                  <li><strong>Localidad</strong> (opcional)</li>
                </ul>
                <p className="text-xs text-blue-600 mt-3">
                  💡 <strong>Tip:</strong> Puedes exportar primero los clientes actuales para ver el formato correcto.
                </p>
              </div>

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
