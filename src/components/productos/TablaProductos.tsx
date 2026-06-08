import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Producto, ProductoOrden, ProductoOrdenCampo } from '../../types/producto';
import { adminProductoEditar } from '../../config/adminPaths';
import { formatPrecio } from '../../utils/format';
import { guardarProductoParaEditorEnNuevaPestana } from '../../utils/productoEditorNav';
import { productoUrl } from '../../utils/productoUrl';

interface TablaProductosProps {
  productos: Producto[];
  selectedIds: Set<string>;
  orden: ProductoOrden;
  onOrdenChange: (campo: ProductoOrdenCampo) => void;
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: (checked: boolean) => void;
  onQuickEdit: (producto: Producto) => void;
  onEliminar: (id: string) => void;
  onDuplicar: (producto: Producto) => void;
  onToggleActivo: (producto: Producto) => void;
  cargando?: boolean;
}

function skuDisplay(p: Producto): string {
  if (p.sku?.trim()) return p.sku.trim();
  return '—';
}

function stockLabel(stock: number | null | undefined): { text: string; className: string } {
  if (stock === 0) return { text: 'Sin existencias', className: 'text-[#d63638]' };
  if (stock != null && stock > 0) return { text: `Hay existencias (${stock})`, className: 'text-[#00a32a]' };
  return { text: 'Hay existencias', className: 'text-[#00a32a]' };
}

function formatFechaAdmin(fecha: string): { estado: string; detalle: string } {
  if (!fecha) return { estado: '—', detalle: '' };
  const d = new Date(fecha);
  if (Number.isNaN(d.getTime())) return { estado: '—', detalle: '' };
  return {
    estado: 'Publicada',
    detalle: d.toLocaleString('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
}

function idCorto(id: string | undefined): string {
  if (!id) return '—';
  return id.slice(0, 8);
}

function SortButton({
  label,
  campo,
  orden,
  onSort,
  align = 'left',
}: {
  label: string;
  campo: ProductoOrdenCampo;
  orden: ProductoOrden;
  onSort: (c: ProductoOrdenCampo) => void;
  align?: 'left' | 'right' | 'center';
}) {
  const active = orden.campo === campo;
  const alignClass =
    align === 'right' ? 'justify-end' : align === 'center' ? 'justify-center' : 'justify-start';
  return (
    <button
      type="button"
      onClick={() => onSort(campo)}
      className={`inline-flex items-center gap-1 w-full font-medium text-[#1d2327] hover:text-[#2271b1] ${alignClass}`}
    >
      <span>{label}</span>
      <span className={`text-[10px] ${active ? 'text-[#2271b1]' : 'text-[#a7aaad]'}`}>
        {active ? (orden.asc ? '▲' : '▼') : '⇅'}
      </span>
    </button>
  );
}

function EditarProductoLink({
  producto,
  className,
  children,
}: {
  producto: Producto;
  className?: string;
  children: ReactNode;
}) {
  /** Siempre guardar antes de abrir pestaña nueva (ruedita / Ctrl+clic no pasan location.state). */
  const guardarParaNuevaPestana = () => {
    guardarProductoParaEditorEnNuevaPestana(producto);
  };

  return (
    <Link
      to={adminProductoEditar(producto.id)}
      state={{ producto }}
      className={className}
      onMouseEnter={guardarParaNuevaPestana}
      onMouseDown={guardarParaNuevaPestana}
      onAuxClick={guardarParaNuevaPestana}
      onClick={(e) => {
        if (e.ctrlKey || e.metaKey) guardarParaNuevaPestana();
      }}
    >
      {children}
    </Link>
  );
}

function RowActions({
  producto,
  onQuickEdit,
  onEliminar,
  onDuplicar,
}: {
  producto: Producto;
  onQuickEdit: (p: Producto) => void;
  onEliminar: (id: string) => void;
  onDuplicar: (p: Producto) => void;
}) {
  const sep = <span className="text-[#c3c4c7]">|</span>;
  return (
    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-1 text-xs opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
      <span className="text-[#646970]">ID: {idCorto(producto.id)}…</span>
      {sep}
      <EditarProductoLink producto={producto} className="text-[#2271b1] hover:underline">
        Editar
      </EditarProductoLink>
      {sep}
      <button type="button" onClick={() => onQuickEdit(producto)} className="text-[#2271b1] hover:underline">
        Edición rápida
      </button>
      {sep}
      <button
        type="button"
        onClick={() => {
          if (confirm(`¿Mover a papelera "${producto.detalle}"?`)) onEliminar(producto.id);
        }}
        className="text-[#b32d2e] hover:underline"
      >
        Papelera
      </button>
      {sep}
      <Link
        to={productoUrl(producto)}
        target="_blank"
        rel="noreferrer"
        className="text-[#2271b1] hover:underline"
      >
        Ver
      </Link>
      {sep}
      <button type="button" onClick={() => onDuplicar(producto)} className="text-[#2271b1] hover:underline">
        Duplicar
      </button>
    </div>
  );
}

export function TablaProductos({
  productos,
  selectedIds,
  orden,
  onOrdenChange,
  onToggleSelect,
  onToggleSelectAll,
  onQuickEdit,
  onEliminar,
  onDuplicar,
  onToggleActivo,
  cargando = false,
}: TablaProductosProps) {
  const todosEnPaginaSeleccionados =
    productos.length > 0 && productos.every((p) => selectedIds.has(p.id));
  const algunoSeleccionado = productos.some((p) => selectedIds.has(p.id));

  if (cargando) {
    return (
      <div className="px-6 py-16 text-center text-sm text-[#646970]">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-2 border-[#2271b1] border-t-transparent mb-3" />
        <p>Cargando productos…</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm text-[#2c3338] border-collapse">
        <thead>
          <tr className="bg-[#f0f6fc] border-b border-[#c3c4c7] text-xs">
            <th className="w-10 px-3 py-3">
              <input
                type="checkbox"
                checked={todosEnPaginaSeleccionados}
                ref={(el) => {
                  if (el) el.indeterminate = algunoSeleccionado && !todosEnPaginaSeleccionados;
                }}
                onChange={(e) => onToggleSelectAll(e.target.checked)}
                className="rounded border-[#8c8f94]"
                title="Seleccionar todos"
              />
            </th>
            <th className="px-3 py-3 text-left min-w-[220px]">
              <SortButton label="Nombre" campo="detalle" orden={orden} onSort={onOrdenChange} />
            </th>
            <th className="px-3 py-3 text-left w-28">
              <SortButton label="SKU" campo="sku" orden={orden} onSort={onOrdenChange} />
            </th>
            <th className="px-3 py-3 text-left w-36">
              <SortButton label="Inventario" campo="stock" orden={orden} onSort={onOrdenChange} />
            </th>
            <th className="px-3 py-3 text-right w-32">
              <SortButton label="Precio" campo="precio" orden={orden} onSort={onOrdenChange} align="right" />
            </th>
            <th className="px-3 py-3 text-left w-36">
              <SortButton label="Categorías" campo="categoria" orden={orden} onSort={onOrdenChange} />
            </th>
            <th className="px-3 py-3 text-left w-28 hidden xl:table-cell">Etiquetas</th>
            <th className="px-3 py-3 text-left w-28">
              <SortButton label="Marcas" campo="marca" orden={orden} onSort={onOrdenChange} />
            </th>
            <th className="px-3 py-3 text-center w-12" title="Destacado / publicado">
              <span className="text-[#dba617]" aria-hidden>
                ★
              </span>
            </th>
            <th className="px-3 py-3 text-left w-40">
              <SortButton label="Fecha" campo="created_at" orden={orden} onSort={onOrdenChange} />
            </th>
          </tr>
        </thead>
        <tbody>
          {productos.length === 0 ? (
            <tr>
              <td colSpan={10} className="px-4 py-12 text-center text-[#646970]">
                No hay productos. Agregá el primero con «Añadir producto».
              </td>
            </tr>
          ) : (
            productos.map((p) => {
              const stock = stockLabel(p.stock);
              const fecha = formatFechaAdmin(p.created_at);
              const publicado = p.activo !== false;
              return (
                <tr
                  key={p.id}
                  className={`group border-b border-[#f0f0f1] hover:bg-[#f6f7f7] ${
                    selectedIds.has(p.id) ? 'bg-[#f0f6fc]' : 'bg-white'
                  } ${!publicado ? 'opacity-75' : ''}`}
                >
                  <td className="px-3 py-3 align-top">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(p.id)}
                      onChange={() => onToggleSelect(p.id)}
                      className="rounded border-[#8c8f94] mt-1"
                    />
                  </td>
                  <td className="px-3 py-3 align-top">
                    <div className="flex gap-3">
                      <div className="w-10 h-10 shrink-0 border border-[#dcdcde] bg-white flex items-center justify-center overflow-hidden">
                        {p.imagen_url ? (
                          <img src={p.imagen_url} alt="" className="max-w-full max-h-full object-contain" />
                        ) : (
                          <span className="text-lg text-[#c3c4c7]">📦</span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <EditarProductoLink
                          producto={p}
                          className="text-left font-medium text-[#2271b1] hover:underline line-clamp-2 block"
                        >
                          {p.detalle}
                        </EditarProductoLink>
                        <RowActions
                          producto={p}
                          onQuickEdit={onQuickEdit}
                          onEliminar={onEliminar}
                          onDuplicar={onDuplicar}
                        />
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 align-top text-[#646970] font-mono text-xs">{skuDisplay(p)}</td>
                  <td className={`px-3 py-3 align-top text-xs font-medium ${stock.className}`}>{stock.text}</td>
                  <td className="px-3 py-3 align-top text-right font-medium tabular-nums">
                    {formatPrecio(p.precio)}
                  </td>
                  <td className="px-3 py-3 align-top text-xs">
                    {p.categoria ? (
                      <EditarProductoLink
                        producto={p}
                        className="text-[#2271b1] hover:underline text-left"
                      >
                        {p.categoria}
                      </EditarProductoLink>
                    ) : (
                      <span className="text-[#a7aaad]">—</span>
                    )}
                  </td>
                  <td className="px-3 py-3 align-top text-[#a7aaad] text-xs hidden xl:table-cell">—</td>
                  <td className="px-3 py-3 align-top text-xs">
                    {p.marca ? (
                      <EditarProductoLink producto={p} className="text-[#2271b1] hover:underline">
                        {p.marca}
                      </EditarProductoLink>
                    ) : (
                      <span className="text-[#a7aaad]">—</span>
                    )}
                  </td>
                  <td className="px-3 py-3 align-top text-center">
                    <button
                      type="button"
                      onClick={() => onToggleActivo(p)}
                      className={`text-lg leading-none ${
                        publicado ? 'text-[#dba617]' : 'text-[#dcdcde] hover:text-[#dba617]'
                      }`}
                      title={publicado ? 'Quitar de publicados' : 'Publicar'}
                      aria-label={publicado ? 'Producto publicado' : 'Borrador'}
                    >
                      {publicado ? '★' : '☆'}
                    </button>
                  </td>
                  <td className="px-3 py-3 align-top text-xs">
                    <span className={publicado ? 'text-[#50575e]' : 'text-[#d63638]'}>
                      {publicado ? fecha.estado : 'Borrador'}
                    </span>
                    {fecha.detalle && (
                      <span className="block text-[#646970] mt-0.5">Publicada el {fecha.detalle}</span>
                    )}
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
