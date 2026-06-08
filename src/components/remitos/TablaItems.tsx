import type { RemitoItem } from '../../types/remito';

interface TablaItemsProps {
  items: RemitoItem[];
  onEditarItem: (index: number, item: RemitoItem) => void;
  onEliminarItem: (index: number) => void;
  onAgregarItem?: () => void; // Nueva prop para agregar item
  readonly?: boolean;
}

export function TablaItems({ items, onEditarItem, onEliminarItem, onAgregarItem, readonly = false }: TablaItemsProps) {
  const formatearMoneda = (valor: number) => {
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS'
    }).format(valor);
  };

  const calcularSubtotal = () => {
    return items.reduce((sum, item) => sum + item.total, 0);
  };

  const calcularDescuentoTotal = () => {
    return items.reduce((sum, item) => {
      const subtotalItem = item.cantidad * item.precio;
      const descuentoItem = subtotalItem * (item.descuento / 100);
      return sum + descuentoItem;
    }, 0);
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-slate-500">
            <tr>
              <th className="px-4 py-3 text-left font-medium w-32">Marca</th>
              <th className="px-4 py-3 text-left font-medium">Detalle</th>
              <th className="px-4 py-3 text-center font-medium w-20">Cant.</th>
              <th className="px-4 py-3 text-right font-medium w-28">Precio</th>
              <th className="px-4 py-3 text-center font-medium w-20">Desc.%</th>
              <th className="px-4 py-3 text-right font-medium w-28">Total</th>
              {!readonly && (
                <th className="px-4 py-3 text-center font-medium w-20">
                  <div className="flex flex-col items-center gap-1">
                    <span>Acciones</span>
                    <span className="text-xs font-normal text-slate-400">(Doble clic para editar)</span>
                  </div>
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr>
                <td
                  colSpan={readonly ? 6 : 7}
                  className={`px-4 py-8 text-center text-sm ${
                    !readonly && onAgregarItem
                      ? 'text-slate-600 cursor-pointer hover:text-slate-900 hover:bg-slate-50 transition-colors'
                      : 'text-slate-500'
                  }`}
                  onDoubleClick={!readonly && onAgregarItem ? onAgregarItem : undefined}
                  title={!readonly && onAgregarItem ? 'Doble clic para agregar un item' : undefined}
                >
                  {!readonly && onAgregarItem ? (
                    <div className="flex flex-col items-center gap-2">
                      <span>No hay items agregados al remito</span>
                      <span className="text-xs text-slate-400 font-normal">
                        💡 Doble clic aquí para agregar el primer item
                      </span>
                    </div>
                  ) : (
                    'No hay items agregados al remito'
                  )}
                </td>
              </tr>
            ) : (
              items.map((item, index) => (
                <tr 
                  key={index} 
                  className={`hover:bg-slate-50 ${!readonly ? 'cursor-pointer' : ''}`}
                  onDoubleClick={!readonly ? () => onEditarItem(index, item) : undefined}
                  title={!readonly ? 'Doble clic para editar' : undefined}
                >
                  <td className="px-4 py-3 text-slate-700 font-mono text-xs">
                    {item.codigo || '-'}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">
                      {item.detalle}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center text-slate-700">
                    {item.cantidad}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-700">
                    {formatearMoneda(item.precio)}
                  </td>
                  <td className="px-4 py-3 text-center text-slate-700">
                    {item.descuento}%
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-slate-900">
                    {formatearMoneda(item.total)}
                  </td>
                  {!readonly && (
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => onEditarItem(index, item)}
                          className="text-xs text-blue-600 hover:text-blue-800 font-medium px-2 py-1"
                        >
                          Editar
                        </button>
                        <button
                          onClick={() => onEliminarItem(index)}
                          className="text-xs text-red-600 hover:text-red-800 font-medium px-2 py-1"
                        >
                          Eliminar
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Totales */}
      {items.length > 0 && (
        <div className="border-t bg-slate-50 px-4 py-3">
          <div className="flex justify-end space-y-1">
            <div className="text-right space-y-1">
              <div className="flex justify-between gap-8 text-sm">
                <span className="text-slate-600">Subtotal:</span>
                <span className="font-medium">{formatearMoneda(calcularSubtotal())}</span>
              </div>
              <div className="flex justify-between gap-8 text-sm">
                <span className="text-slate-600">Descuento:</span>
                <span className="font-medium text-red-600">-{formatearMoneda(calcularDescuentoTotal())}</span>
              </div>
              <div className="flex justify-between gap-8 text-base font-semibold border-t pt-1">
                <span className="text-slate-900">Total:</span>
                <span className="text-slate-900">{formatearMoneda(calcularSubtotal() - calcularDescuentoTotal())}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
