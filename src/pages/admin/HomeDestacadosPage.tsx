import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ProductosService } from '../../services/productosService';
import { HOME_DESTACADOS } from '../../config/homeContent';
import { adminPaths, adminProductoEditar } from '../../config/adminPaths';
import { formatPrecio } from '../../utils/format';
import type { Producto } from '../../types/producto';

type Seccion = 'nuevos' | 'masVendidos';

function limiteSeccion(seccion: Seccion): number {
  return seccion === 'nuevos' ? HOME_DESTACADOS.nuevosMax : HOME_DESTACADOS.masVendidosMax;
}

function flagSeccion(seccion: Seccion): 'home_nuevos' | 'home_mas_vendido' {
  return seccion === 'nuevos' ? 'home_nuevos' : 'home_mas_vendido';
}

function tituloSeccion(seccion: Seccion): string {
  return seccion === 'nuevos' ? 'Nuevos productos' : 'Equipamiento más vendido';
}

function ListaDestacados({
  titulo,
  subtitulo,
  productos,
  max,
  cargando,
  onQuitar,
  onSubir,
  onBajar,
}: {
  titulo: string;
  subtitulo: string;
  productos: Producto[];
  max: number;
  cargando: boolean;
  onQuitar: (p: Producto) => void;
  onSubir: (p: Producto) => void;
  onBajar: (p: Producto) => void;
}) {
  return (
    <div className="bg-white border border-[#c3c4c7] shadow-sm">
      <div className="px-4 py-3 border-b border-[#c3c4c7] bg-[#f6f7f7]">
        <h2 className="text-sm font-semibold text-[#1d2327]">{titulo}</h2>
        <p className="text-xs text-[#646970] mt-0.5">
          {subtitulo} · {productos.length}/{max} seleccionados
        </p>
      </div>
      {productos.length === 0 ? (
        <p className="p-4 text-sm text-[#646970]">
          Todavía no elegiste productos para este bloque. Buscá abajo y agregalos.
        </p>
      ) : (
        <ul className="divide-y divide-[#dcdcde]">
          {productos.map((p, i) => (
            <li key={p.id} className="flex items-center gap-3 px-4 py-3">
              <div className="w-12 h-12 shrink-0 bg-[#f0f0f1] border border-[#dcdcde] flex items-center justify-center overflow-hidden">
                {p.imagen_url ? (
                  <img src={p.imagen_url} alt="" className="max-w-full max-h-full object-contain" />
                ) : (
                  <span className="text-[10px] text-[#a7aaad]">Sin foto</span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-[#1d2327] line-clamp-2">{p.detalle}</p>
                <p className="text-xs text-[#646970] tabular-nums">{formatPrecio(p.precio)}</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={cargando || i === 0}
                  onClick={() => onSubir(p)}
                  className="px-2 py-1 text-xs border border-[#8c8f94] rounded-sm disabled:opacity-40 hover:bg-[#f6f7f7]"
                  title="Subir"
                >
                  ↑
                </button>
                <button
                  type="button"
                  disabled={cargando || i === productos.length - 1}
                  onClick={() => onBajar(p)}
                  className="px-2 py-1 text-xs border border-[#8c8f94] rounded-sm disabled:opacity-40 hover:bg-[#f6f7f7]"
                  title="Bajar"
                >
                  ↓
                </button>
                <Link
                  to={adminProductoEditar(p.id)}
                  className="px-2 py-1 text-xs text-[#2271b1] hover:underline"
                >
                  Editar
                </Link>
                <button
                  type="button"
                  disabled={cargando}
                  onClick={() => onQuitar(p)}
                  className="px-2 py-1 text-xs text-[#b32d2e] hover:underline disabled:opacity-50"
                >
                  Quitar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function HomeDestacadosPage() {
  const [nuevos, setNuevos] = useState<Producto[]>([]);
  const [masVendidos, setMasVendidos] = useState<Producto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [resultados, setResultados] = useState<Producto[]>([]);
  const [buscando, setBuscando] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const data = await ProductosService.listarHomeDestacados();
      setNuevos(data.nuevos);
      setMasVendidos(data.masVendidos);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar destacados');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  useEffect(() => {
    const t = busqueda.trim();
    if (t.length < 2) {
      setResultados([]);
      return;
    }
    const timer = setTimeout(() => {
      setBuscando(true);
      ProductosService.buscar(t, 15)
        .then(setResultados)
        .catch(() => setResultados([]))
        .finally(() => setBuscando(false));
    }, 350);
    return () => clearTimeout(timer);
  }, [busqueda]);

  const listaSeccion = (seccion: Seccion) => (seccion === 'nuevos' ? nuevos : masVendidos);

  const setListaSeccion = (seccion: Seccion, lista: Producto[]) => {
    if (seccion === 'nuevos') setNuevos(lista);
    else setMasVendidos(lista);
  };

  const reordenar = async (seccion: Seccion, lista: Producto[]) => {
    setGuardando(true);
    try {
      await Promise.all(
        lista.map((p, i) =>
          ProductosService.actualizarHomeDestacado(p.id, { home_orden: i + 1 })
        )
      );
      setListaSeccion(
        seccion,
        lista.map((p, i) => ({ ...p, home_orden: i + 1 }))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al ordenar');
    } finally {
      setGuardando(false);
    }
  };

  const agregar = async (p: Producto, seccion: Seccion) => {
    const lista = listaSeccion(seccion);
    const max = limiteSeccion(seccion);
    const flag = flagSeccion(seccion);
    if (lista.some((x) => x.id === p.id)) {
      setError('Ese producto ya está en esta sección.');
      return;
    }
    if (lista.length >= max) {
      setError(`Máximo ${max} productos en "${tituloSeccion(seccion)}". Quitá uno antes de agregar otro.`);
      return;
    }
    if (p.activo === false) {
      setError('Publicá el producto antes de mostrarlo en el inicio.');
      return;
    }
    setGuardando(true);
    setError(null);
    try {
      const orden = lista.length + 1;
      const patch =
        seccion === 'nuevos'
          ? { home_nuevos: true, home_orden: orden }
          : { home_mas_vendido: true, home_orden: orden };
      const actualizado = await ProductosService.actualizarHomeDestacado(p.id, patch);
      setListaSeccion(seccion, [...lista, { ...actualizado, [flag]: true, home_orden: orden }]);
      setBusqueda('');
      setResultados([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al agregar');
    } finally {
      setGuardando(false);
    }
  };

  const quitar = async (p: Producto, seccion: Seccion) => {
    setGuardando(true);
    setError(null);
    try {
      const patch =
        seccion === 'nuevos'
          ? { home_nuevos: false, home_orden: null }
          : { home_mas_vendido: false, home_orden: null };
      await ProductosService.actualizarHomeDestacado(p.id, patch);
      const restante = listaSeccion(seccion)
        .filter((x) => x.id !== p.id)
        .map((x, i) => ({ ...x, home_orden: i + 1 }));
      setListaSeccion(seccion, restante);
      if (restante.length > 0) {
        await Promise.all(
          restante.map((item, i) =>
            ProductosService.actualizarHomeDestacado(item.id, { home_orden: i + 1 })
          )
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al quitar');
    } finally {
      setGuardando(false);
    }
  };

  const mover = (seccion: Seccion, id: string, dir: -1 | 1) => {
    const lista = listaSeccion(seccion);
    const i = lista.findIndex((x) => x.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= lista.length) return;
    const next = [...lista];
    [next[i], next[j]] = [next[j], next[i]];
    setListaSeccion(seccion, next);
    void reordenar(seccion, next);
  };

  const enSeccion = (p: Producto) => ({
    nuevos: p.home_nuevos || nuevos.some((x) => x.id === p.id),
    masVendidos: p.home_mas_vendido || masVendidos.some((x) => x.id === p.id),
  });

  return (
    <section className="min-h-full bg-[#f0f0f1] p-4 md:p-6 space-y-4 max-w-5xl">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-normal text-[#1d2327]">Productos del inicio</h1>
          <p className="text-sm text-[#646970] mt-1 max-w-xl">
            Elegí qué productos aparecen en la página principal: el bloque de nuevos (hasta{' '}
            {HOME_DESTACADOS.nuevosMax}) y el de más vendidos (hasta {HOME_DESTACADOS.masVendidosMax}).
            Si no marcás ninguno, la web muestra productos del catálogo por defecto.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center rounded-sm border border-[#8c8f94] bg-white px-3 py-1.5 text-sm hover:bg-[#f6f7f7]"
          >
            Ver inicio
          </Link>
          <Link
            to={adminPaths.productos}
            className="inline-flex items-center rounded-sm border border-[#2271b1] bg-white px-3 py-1.5 text-sm text-[#2271b1] hover:bg-[#f0f6fc]"
          >
            Todos los productos
          </Link>
        </div>
      </header>

      {error && (
        <div className="rounded-sm border border-[#d63638] bg-[#fcf0f1] px-4 py-3 text-sm text-[#b32d2e]">
          {error}
          <button type="button" className="ml-2 underline" onClick={() => setError(null)}>
            Cerrar
          </button>
        </div>
      )}

      {cargando ? (
        <p className="text-sm text-[#646970]">Cargando…</p>
      ) : (
        <div className="space-y-6">
          <ListaDestacados
            titulo="Nuevos productos"
            subtitulo="Primera grilla del inicio"
            productos={nuevos}
            max={HOME_DESTACADOS.nuevosMax}
            cargando={guardando}
            onQuitar={(p) => quitar(p, 'nuevos')}
            onSubir={(p) => mover('nuevos', p.id, -1)}
            onBajar={(p) => mover('nuevos', p.id, 1)}
          />
          <ListaDestacados
            titulo="Equipamiento profesional más vendido"
            subtitulo="Segunda grilla del inicio"
            productos={masVendidos}
            max={HOME_DESTACADOS.masVendidosMax}
            cargando={guardando}
            onQuitar={(p) => quitar(p, 'masVendidos')}
            onSubir={(p) => mover('masVendidos', p.id, -1)}
            onBajar={(p) => mover('masVendidos', p.id, 1)}
          />
        </div>
      )}

      <div className="bg-white border border-[#c3c4c7] shadow-sm p-4">
        <h2 className="text-sm font-semibold text-[#1d2327] mb-2">Agregar producto</h2>
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por nombre, marca o SKU (mín. 2 letras)…"
          className="w-full border border-[#8c8f94] rounded-sm px-3 py-2 text-sm mb-3"
        />
        {buscando && <p className="text-xs text-[#646970] mb-2">Buscando…</p>}
        {resultados.length > 0 && (
          <ul className="border border-[#dcdcde] divide-y divide-[#dcdcde] max-h-72 overflow-y-auto">
            {resultados.map((p) => {
              const flags = enSeccion(p);
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
                  <span className="flex-1 min-w-[200px] line-clamp-1">{p.detalle}</span>
                  <span className="text-xs text-[#646970] tabular-nums">{formatPrecio(p.precio)}</span>
                  {p.activo === false && (
                    <span className="text-xs text-[#d63638]">Borrador</span>
                  )}
                  <button
                    type="button"
                    disabled={guardando || flags.nuevos || nuevos.length >= HOME_DESTACADOS.nuevosMax}
                    onClick={() => agregar(p, 'nuevos')}
                    className="text-xs px-2 py-1 border border-[#2271b1] text-[#2271b1] rounded-sm disabled:opacity-40 hover:bg-[#f0f6fc]"
                  >
                    {flags.nuevos ? 'En nuevos' : '+ Nuevos'}
                  </button>
                  <button
                    type="button"
                    disabled={
                      guardando || flags.masVendidos || masVendidos.length >= HOME_DESTACADOS.masVendidosMax
                    }
                    onClick={() => agregar(p, 'masVendidos')}
                    className="text-xs px-2 py-1 border border-[#f97316] text-[#ea580c] rounded-sm disabled:opacity-40 hover:bg-orange-50"
                  >
                    {flags.masVendidos ? 'En más vendidos' : '+ Más vendidos'}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
