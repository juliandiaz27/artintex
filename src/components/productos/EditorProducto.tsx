import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Producto, ProductoFormData } from '../../types/producto';
import { slugify, formatPrecio } from '../../utils/format';
import { productoUrl } from '../../utils/productoUrl';
import { ImagenProductoEditor } from './ImagenProductoEditor';
import { DescripcionEditor } from './DescripcionEditor';
import { adminPaths } from '../../config/adminPaths';
import { HOME_DESTACADOS } from '../../config/homeContent';

type TabDatos = 'general' | 'inventario' | 'avanzado';

function MetaBox({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="bg-white border border-[#c3c4c7] shadow-sm">
      <div className="px-3 py-2 border-b border-[#c3c4c7] bg-[#f6f7f7]">
        <h3 className="text-sm font-semibold text-[#1d2327]">{title}</h3>
      </div>
      <div className="p-3">{children}</div>
    </div>
  );
}

function idCorto(id: string | undefined): string {
  if (!id) return '—';
  return id.slice(0, 8);
}

function productoToForm(p: Producto | null): ProductoFormData {
  if (!p) {
    return {
      detalle: '',
      marca: '',
      precio: 0,
      descripcion: '',
      categoria: '',
      stock: null,
      activo: true,
      slug: '',
      sku: '',
      imagen_url: '',
      home_nuevos: false,
      home_mas_vendido: false,
      home_orden: null,
    };
  }
  return {
    detalle: p.detalle,
    marca: p.marca || '',
    precio: p.precio,
    descripcion: p.descripcion || '',
    categoria: p.categoria || '',
    stock: p.stock ?? null,
    activo: p.activo !== false,
    slug: p.slug || '',
    sku: p.sku || '',
    imagen_url: p.imagen_url || '',
    home_nuevos: p.home_nuevos === true,
    home_mas_vendido: p.home_mas_vendido === true,
    home_orden: p.home_orden ?? null,
  };
}

interface EditorProductoProps {
  producto: Producto | null;
  categorias: string[];
  marcasSugeridas: string[];
  onGuardar: (data: ProductoFormData) => Promise<void>;
  onEliminar?: () => Promise<void>;
  cargando?: boolean;
}

export function EditorProducto({
  producto,
  categorias,
  marcasSugeridas,
  onGuardar,
  onEliminar,
  cargando = false,
}: EditorProductoProps) {
  const [form, setForm] = useState<ProductoFormData>(() => productoToForm(producto));
  const [tab, setTab] = useState<TabDatos>('general');
  const [controlarStock, setControlarStock] = useState(producto?.stock != null);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [buscarCategoria, setBuscarCategoria] = useState('');

  useEffect(() => {
    setForm(productoToForm(producto));
    setControlarStock(producto?.stock != null);
  }, [producto]);

  const set = <K extends keyof ProductoFormData>(key: K, value: ProductoFormData[K]) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'detalle' && !producto && !prev.slug) {
        next.slug = slugify(String(value));
      }
      return next;
    });
    if (errores[key as string]) {
      setErrores((e) => ({ ...e, [key]: '' }));
    }
  };

  const validar = (): boolean => {
    const e: Record<string, string> = {};
    if (!form.detalle.trim()) e.detalle = 'El nombre es obligatorio';
    if (form.precio < 0 || Number.isNaN(form.precio)) e.precio = 'Precio inválido';
    if (form.precio === 0) e.precio = 'Ingresá un precio mayor a 0';
    setErrores(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validar()) return;
    const payload: ProductoFormData = {
      ...form,
      stock: controlarStock ? (form.stock ?? 0) : null,
    };
    await onGuardar(payload);
  };

  const slugPreview = form.slug || slugify(form.detalle) || 'producto';
  const categoriasFiltradas = categorias.filter((c) =>
    c.toLowerCase().includes(buscarCategoria.toLowerCase())
  );

  return (
    <form onSubmit={submit} className="min-h-full bg-[#f0f0f1] pb-12">
      <div className="max-w-[1200px] mx-auto px-4 py-4">
        <p className="text-sm text-[#646970] mb-4">
          <Link to={adminPaths.productos} className="text-[#2271b1] hover:underline">
            ← Productos
          </Link>
        </p>

        <input
          type="text"
          value={form.detalle}
          onChange={(e) => set('detalle', e.target.value)}
          placeholder="Nombre del producto"
          className={`w-full text-2xl font-normal border bg-white px-3 py-3 mb-2 focus:outline-none focus:border-[#2271b1] focus:ring-1 focus:ring-[#2271b1] ${
            errores.detalle ? 'border-red-400' : 'border-[#8c8f94]'
          }`}
        />
        {errores.detalle && <p className="text-xs text-red-600 mb-2">{errores.detalle}</p>}

        <p className="text-xs text-[#646970] mb-5">
          Enlace permanente:{' '}
          <span className="text-[#2271b1]">/producto/{slugPreview}</span>
        </p>

        <div className="grid lg:grid-cols-[1fr_300px] gap-5 items-start">
          <div className="space-y-4 min-w-0">
            <MetaBox title="Descripción del producto">
              <DescripcionEditor
                key={producto?.id ?? 'nuevo'}
                value={form.descripcion || ''}
                onChange={(html) => set('descripcion', html)}
                disabled={cargando}
              />
              <p className="text-xs text-[#646970] mt-2">
                Editor visual: negrita, listas y enlaces. Se muestra en la ficha pública del producto.
              </p>
            </MetaBox>

            <MetaBox title="Datos del producto">
              <p className="text-xs text-[#646970] mb-3">Producto simple</p>
              <div className="flex border-b border-[#c3c4c7] mb-4 -mx-1">
                {(
                  [
                    ['general', 'General'],
                    ['inventario', 'Inventario'],
                    ['avanzado', 'Avanzado'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTab(id)}
                    className={`px-4 py-2 text-sm border-b-2 -mb-px ${
                      tab === id
                        ? 'border-[#2271b1] text-[#2271b1] font-medium'
                        : 'border-transparent text-[#646970] hover:text-[#1d2327]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {tab === 'general' && (
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#1d2327] mb-1">SKU</label>
                    <input
                      type="text"
                      value={form.sku || ''}
                      onChange={(e) => set('sku', e.target.value)}
                      placeholder="Ej. 11000017"
                      className="w-full border border-[#8c8f94] rounded-sm px-2 py-1.5 text-sm font-mono"
                      autoComplete="off"
                    />
                    <p className="text-xs text-[#646970] mt-1">Código de inventario del producto.</p>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1d2327] mb-1">
                      Precio normal ($)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={form.precio || ''}
                      onChange={(e) => set('precio', parseFloat(e.target.value) || 0)}
                      className={`w-full border rounded-sm px-2 py-1.5 text-sm ${
                        errores.precio ? 'border-red-400' : 'border-[#8c8f94]'
                      }`}
                    />
                    {errores.precio && (
                      <p className="text-xs text-red-600 mt-1">{errores.precio}</p>
                    )}
                    {form.precio > 0 && (
                      <p className="text-xs text-[#646970] mt-1">Vista previa: {formatPrecio(form.precio)}</p>
                    )}
                  </div>
                </div>
              )}

              {tab === 'inventario' && (
                <div className="space-y-4">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={controlarStock}
                      onChange={(e) => {
                        setControlarStock(e.target.checked);
                        if (!e.target.checked) set('stock', null);
                        else if (form.stock == null) set('stock', 0);
                      }}
                    />
                    Gestionar inventario
                  </label>
                  {controlarStock && (
                    <div>
                      <label className="block text-xs font-medium text-[#1d2327] mb-1">Cantidad en stock</label>
                      <input
                        type="number"
                        min={0}
                        value={form.stock ?? 0}
                        onChange={(e) => set('stock', parseInt(e.target.value, 10) || 0)}
                        className="w-32 border border-[#8c8f94] rounded-sm px-2 py-1.5 text-sm"
                      />
                      <p className="text-xs text-[#646970] mt-1">
                        {(form.stock ?? 0) > 0 ? 'Hay existencias' : 'Sin existencias'}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {tab === 'avanzado' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-[#1d2327] mb-1">Slug (URL)</label>
                    <input
                      type="text"
                      value={form.slug || ''}
                      onChange={(e) => set('slug', e.target.value)}
                      className="w-full border border-[#8c8f94] rounded-sm px-2 py-1.5 text-sm font-mono"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={form.activo !== false}
                      onChange={(e) => set('activo', e.target.checked)}
                    />
                    Publicado (visible en la tienda)
                  </label>
                </div>
              )}
            </MetaBox>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-4">
            <MetaBox title="Publicar">
              <div className="text-xs space-y-2 text-[#646970] mb-4">
                <p>
                  <span className="font-medium text-[#1d2327]">Estado: </span>
                  {form.activo !== false ? (
                    <span className="text-[#00a32a]">Publicado</span>
                  ) : (
                    <span className="text-[#d63638]">Borrador</span>
                  )}
                </p>
                {producto && (
                  <p>
                    <span className="font-medium text-[#1d2327]">ID: </span>
                    <span className="font-mono text-[10px]">{idCorto(producto.id)}…</span>
                  </p>
                )}
              </div>
              <div className="flex flex-col gap-2">
                <button
                  type="submit"
                  disabled={cargando}
                  className="w-full py-2 bg-[#2271b1] hover:bg-[#135e96] text-white text-sm font-medium rounded-sm disabled:opacity-50"
                >
                  {cargando ? 'Guardando…' : producto ? 'Actualizar' : 'Publicar'}
                </button>
                {producto && (
                  <Link
                    to={productoUrl(producto)}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full py-2 text-center border border-[#8c8f94] bg-white text-sm rounded-sm hover:bg-[#f6f7f7]"
                  >
                    Ver en la tienda
                  </Link>
                )}
                <Link
                  to={adminPaths.productos}
                  className="w-full py-2 text-center text-sm text-[#646970] hover:text-[#1d2327]"
                >
                  Volver al listado
                </Link>
                {producto && onEliminar && (
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm(`¿Eliminar "${producto.detalle}"?`)) onEliminar();
                    }}
                    className="w-full py-2 text-sm text-[#b32d2e] hover:underline"
                  >
                    Mover a papelera
                  </button>
                )}
              </div>
            </MetaBox>

            <MetaBox title="Imagen del producto">
              <ImagenProductoEditor
                imagenUrl={form.imagen_url || ''}
                slugBase={form.slug || slugify(form.detalle) || 'producto'}
                onChange={(url) => set('imagen_url', url)}
                disabled={cargando}
              />
              <p className="text-xs text-[#646970] mt-2">
                Subí una foto nueva o elegí una de la biblioteca. Recordá pulsar Actualizar para guardar.
              </p>
            </MetaBox>

            <MetaBox title="Categorías del producto">
              <input
                type="search"
                value={buscarCategoria}
                onChange={(e) => setBuscarCategoria(e.target.value)}
                placeholder="Buscar categorías…"
                className="w-full border border-[#8c8f94] rounded-sm px-2 py-1.5 text-xs mb-2"
              />
              <div className="max-h-40 overflow-y-auto border border-[#c3c4c7] rounded-sm p-2 space-y-1">
                {categoriasFiltradas.length === 0 ? (
                  <p className="text-xs text-[#646970]">Sin categorías o escribí una nueva abajo.</p>
                ) : (
                  categoriasFiltradas.map((cat) => (
                    <label key={cat} className="flex items-center gap-2 text-sm cursor-pointer">
                      <input
                        type="radio"
                        name="categoria"
                        checked={form.categoria === cat}
                        onChange={() => set('categoria', cat)}
                      />
                      {cat}
                    </label>
                  ))
                )}
              </div>
              <input
                type="text"
                value={form.categoria || ''}
                onChange={(e) => set('categoria', e.target.value)}
                placeholder="O escribir categoría nueva"
                className="w-full mt-2 border border-[#8c8f94] rounded-sm px-2 py-1.5 text-xs"
              />
            </MetaBox>

            {producto && (
              <MetaBox title="Página de inicio">
                <p className="text-xs text-[#646970] mb-3">
                  Marcá en qué bloque del inicio querés mostrar este producto. También podés gestionar todos desde{' '}
                  <Link to={adminPaths.productosHome} className="text-[#2271b1] hover:underline">
                    Productos del inicio
                  </Link>
                  .
                </p>
                <label className="flex items-center gap-2 text-sm mb-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.home_nuevos === true}
                    onChange={(e) => set('home_nuevos', e.target.checked)}
                  />
                  Nuevos productos (máx. {HOME_DESTACADOS.nuevosMax})
                </label>
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.home_mas_vendido === true}
                    onChange={(e) => set('home_mas_vendido', e.target.checked)}
                  />
                  Más vendidos (máx. {HOME_DESTACADOS.masVendidosMax})
                </label>
              </MetaBox>
            )}

            <MetaBox title="Marcas">
              <input
                type="text"
                value={form.marca || ''}
                onChange={(e) => set('marca', e.target.value)}
                list="marcas-list"
                placeholder="Marca del producto"
                className="w-full border border-[#8c8f94] rounded-sm px-2 py-1.5 text-sm"
              />
              <datalist id="marcas-list">
                {marcasSugeridas.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </MetaBox>
          </aside>
        </div>
      </div>
    </form>
  );
}
