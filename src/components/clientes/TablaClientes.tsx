import type { Cliente } from '../../types/cliente';

interface TablaClientesProps {
  clientes: Cliente[];
  onEditar: (cliente: Cliente) => void;
  onEliminar: (id: string) => void;
  cargando?: boolean;
}

export function TablaClientes({ clientes, onEditar, onEliminar, cargando = false }: TablaClientesProps) {
  if (cargando) {
    return (
      <div className="rounded-xl bg-white shadow-sm border overflow-hidden">
        <div className="px-4 py-8 text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-slate-900"></div>
          <p className="mt-2 text-sm text-slate-600">Cargando clientes...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-white shadow-sm border overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-slate-500">
            <tr>
              <th className="px-4 py-3 text-left font-medium">Código</th>
              <th className="px-4 py-3 text-left font-medium">Razón Social</th>
              <th className="px-4 py-3 text-left font-medium">Nombre</th>
              <th className="px-4 py-3 text-left font-medium">Localidad</th>
              <th className="px-4 py-3 text-left font-medium">Teléfono</th>
              <th className="px-4 py-3 text-right font-medium">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {clientes.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-8 text-center text-sm text-slate-500"
                >
                  No hay clientes registrados. ¡Agrega el primero!
                </td>
              </tr>
            ) : (
              clientes.map((cliente) => (
                <tr key={cliente.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-slate-700">
                    {cliente.codigo || '-'}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">
                      {cliente.razon_social}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {cliente.nombre || '-'}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {cliente.localidad || '-'}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {cliente.telefono || '-'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => onEditar(cliente)}
                        className="text-sm text-blue-600 hover:text-blue-800 font-medium"
                      >
                        Editar
                      </button>
                      <button
                        onClick={() => {
                          if (confirm(`¿Estás seguro de eliminar a ${cliente.razon_social}?`)) {
                            onEliminar(cliente.id);
                          }
                        }}
                        className="text-sm text-red-600 hover:text-red-800 font-medium"
                      >
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
