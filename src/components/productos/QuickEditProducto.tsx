import { useState, useEffect, type FormEvent } from 'react';
import type { Producto } from '../../types/producto';

interface QuickEditProductoProps {
  producto: Producto;
  onGuardar: (data: { precio: number; stock: number | null; activo: boolean }) => Promise<void>;
  onCerrar: () => void;
  cargando?: boolean;
}

export function QuickEditProducto({ producto, onGuardar, onCerrar, cargando }: QuickEditProductoProps) {
  const [precio, setPrecio] = useState(String(producto.precio));
  const [stock, setStock] = useState(producto.stock != null ? String(producto.stock) : '');
  const [activo, setActivo] = useState(producto.activo !== false);

  useEffect(() => {
    setPrecio(String(producto.precio));
    setStock(producto.stock != null ? String(producto.stock) : '');
    setActivo(producto.activo !== false);
  }, [producto]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const p = Number(precio.replace(',', '.'));
    if (Number.isNaN(p) || p < 0) return;
    const s = stock.trim() === '' ? null : Number(stock);
    if (s !== null && (Number.isNaN(s) || s < 0)) return;
    await onGuardar({ precio: p, stock: s, activo });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4 bg-black/40">
      <form
        onSubmit={submit}
        className="bg-white border border-[#c3c4c7] shadow-xl w-full max-w-lg rounded-sm"
      >
        <div className="px-4 py-3 border-b border-[#c3c4c7] bg-[#f6f7f7] flex justify-between items-center">
          <h3 className="text-sm font-semibold text-[#1d2327]">Edición rápida</h3>
          <button type="button" onClick={onCerrar} className="text-[#646970] hover:text-[#1d2327] text-xl leading-none px-1">
            x
          </button>
        </div>
        <div className="p-4 space-y-4">
          <p className="text-sm text-[#2271b1] font-medium line-clamp-2">{producto.detalle}</p>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#1d2327] mb-1">Precio</label>
              <input
                type="text"
                inputMode="decimal"
                value={precio}
                onChange={(e) => setPrecio(e.target.value)}
                className="w-full border border-[#8c8f94] rounded-sm px-2 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1d2327] mb-1">Stock</label>
              <input
                type="text"
                inputMode="numeric"
                placeholder="Vacio = sin control"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full border border-[#8c8f94] rounded-sm px-2 py-1.5 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#1d2327] mb-1">Estado</label>
            <select
              value={activo ? 'publish' : 'draft'}
              onChange={(e) => setActivo(e.target.value === 'publish')}
              className="w-full border border-[#8c8f94] rounded-sm px-2 py-1.5 text-sm"
            >
              <option value="publish">Publicada</option>
              <option value="draft">Borrador</option>
            </select>
          </div>
        </div>
        <div className="px-4 py-3 border-t border-[#c3c4c7] bg-[#f6f7f7] flex justify-end gap-2">
          <button
            type="button"
            onClick={onCerrar}
            className="px-3 py-1.5 text-sm border border-[#8c8f94] rounded-sm bg-white hover:bg-[#f0f0f1]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={cargando}
            className="px-3 py-1.5 text-sm rounded-sm bg-[#2271b1] text-white hover:bg-[#135e96] disabled:opacity-50"
          >
            {cargando ? 'Guardando...' : 'Actualizar'}
          </button>
        </div>
      </form>
    </div>
  );
}
