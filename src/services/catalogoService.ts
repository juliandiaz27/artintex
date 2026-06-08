import { supabase, isSupabaseConfigured } from '../supabaseClient';
import { DEMO_PRODUCTOS } from '../data/demoProductos';
import { HOME_DESTACADOS } from '../config/homeContent';
import { isMissingColumnError } from '../utils/supabaseSchema';
import type { Producto } from '../types/producto';
import { limpiarTextoEncoding } from '../utils/textEncoding';

/** Si las columnas home_* no existen en Supabase, no reintentar en cada request */
let homeDestacadosDisponible: boolean | null = null;

const COL_DESCRIPCION = 'detalle';

/** Solo columnas necesarias en la tienda (menos datos por request) */
const COLS_TIENDA =
  'id,detalle,marca,precio,activo,slug,sku,imagen_url,categoria,stock,created_at';
const COLS_DETALLE = `${COLS_TIENDA},descripcion`;

let categoriasCache: { data: { nombre: string; count: number }[]; ts: number } | null = null;
const CATEGORIAS_CACHE_MS = 5 * 60 * 1000;

export interface FiltrosCatalogo {
  termino?: string;
  categoria?: string;
  precioMin?: number;
  precioMax?: number;
  orden?: 'default' | 'price_asc' | 'price_desc' | 'name_asc';
}

export interface ResultadoCatalogo {
  productos: Producto[];
  total: number;
}

function mapRow(row: Record<string, unknown>): Producto {
  const detalle = limpiarTextoEncoding((row.detalle ?? row.nombre ?? '') as string);
  const precioRaw = row.precio != null ? Number(row.precio) : 0;
  const marcaRaw = (row.marca as string) || '';
  const catRaw = (row.categoria as string) || '';
  const descRaw = (row.descripcion as string) || '';
  return {
    id: row.id as string,
    detalle,
    marca: marcaRaw ? limpiarTextoEncoding(marcaRaw) : undefined,
    precio: Number.isFinite(precioRaw) ? precioRaw : 0,
    created_at: (row.created_at as string) ?? '',
    categoria: catRaw ? limpiarTextoEncoding(catRaw) : undefined,
    imagen_url: (row.imagen_url as string) || undefined,
    activo: row.activo !== false,
    stock: row.stock != null ? Number(row.stock) : null,
    slug: (row.slug as string) || undefined,
    sku: (row.sku as string) || undefined,
    descripcion: descRaw ? limpiarTextoEncoding(descRaw) : undefined,
  };
}

function aplicarOrden(q: ReturnType<typeof supabase.from>, orden: FiltrosCatalogo['orden']) {
  switch (orden) {
    case 'price_asc':
      return q.order('precio', { ascending: true });
    case 'price_desc':
      return q.order('precio', { ascending: false });
    case 'name_asc':
      return q.order(COL_DESCRIPCION, { ascending: true });
    default:
      return q.order(COL_DESCRIPCION, { ascending: true });
  }
}

export class CatalogoService {
  static readonly POR_PAGINA = 24;

  private static listarDemo(pagina: number, filtros: FiltrosCatalogo): ResultadoCatalogo {
    let lista = [...DEMO_PRODUCTOS];
    const t = filtros.termino?.trim().toLowerCase();
    if (t) {
      lista = lista.filter(
        (p) =>
          p.detalle.toLowerCase().includes(t) ||
          p.marca?.toLowerCase().includes(t) ||
          p.categoria?.toLowerCase().includes(t)
      );
    }
    if (filtros.categoria) {
      lista = lista.filter((p) => p.categoria === filtros.categoria);
    }
    if (filtros.precioMin != null) lista = lista.filter((p) => p.precio >= filtros.precioMin!);
    if (filtros.precioMax != null) lista = lista.filter((p) => p.precio <= filtros.precioMax!);
    switch (filtros.orden) {
      case 'price_asc':
        lista.sort((a, b) => a.precio - b.precio);
        break;
      case 'price_desc':
        lista.sort((a, b) => b.precio - a.precio);
        break;
      default:
        lista.sort((a, b) => a.detalle.localeCompare(b.detalle, 'es'));
    }
    const total = lista.length;
    const desde = (pagina - 1) * this.POR_PAGINA;
    return {
      productos: lista.slice(desde, desde + this.POR_PAGINA),
      total,
    };
  }

  private static queryBase() {
    return supabase.from('productos').select(COLS_TIENDA, { count: 'exact' }).eq('activo', true);
  }

  static async listar(
    pagina: number,
    filtros: FiltrosCatalogo = {}
  ): Promise<ResultadoCatalogo> {
    if (!isSupabaseConfigured) return this.listarDemo(pagina, filtros);

    const desde = (pagina - 1) * this.POR_PAGINA;
    const hasta = desde + this.POR_PAGINA - 1;

    let q = this.queryBase();

    if (filtros.termino?.trim()) {
      const t = filtros.termino.trim();
      q = q.or(`detalle.ilike.%${t}%,marca.ilike.%${t}%,categoria.ilike.%${t}%`);
    }
    if (filtros.categoria) {
      q = q.eq('categoria', filtros.categoria);
    }
    if (filtros.precioMin != null) {
      q = q.gte('precio', filtros.precioMin);
    }
    if (filtros.precioMax != null) {
      q = q.lte('precio', filtros.precioMax);
    }

    q = aplicarOrden(q, filtros.orden);
    const { data, error, count } = await q.range(desde, hasta);

    if (error) {
      if (error.message.includes('activo') || error.code === '42703') {
        return this.listarSinActivo(pagina, filtros);
      }
      throw new Error(error.message);
    }

    return {
      productos: (data || []).map((r) => mapRow(r as Record<string, unknown>)),
      total: count ?? 0,
    };
  }

  /** Fallback si la columna activo aún no existe en Supabase */
  private static async listarSinActivo(
    pagina: number,
    filtros: FiltrosCatalogo
  ): Promise<ResultadoCatalogo> {
    const desde = (pagina - 1) * this.POR_PAGINA;
    const hasta = desde + this.POR_PAGINA - 1;
    let q = supabase.from('productos').select(COLS_TIENDA, { count: 'exact' });
    if (filtros.termino?.trim()) {
      const t = filtros.termino.trim();
      q = q.or(`detalle.ilike.%${t}%,marca.ilike.%${t}%`);
    }
    if (filtros.categoria) {
      q = q.eq('categoria', filtros.categoria);
    }
    if (filtros.precioMin != null) {
      q = q.gte('precio', filtros.precioMin);
    }
    if (filtros.precioMax != null) {
      q = q.lte('precio', filtros.precioMax);
    }
    q = aplicarOrden(q, filtros.orden);
    const { data, error, count } = await q.range(desde, hasta);
    if (error) throw new Error(error.message);
    return {
      productos: (data || []).map((r) => mapRow(r as Record<string, unknown>)),
      total: count ?? 0,
    };
  }

  static async obtenerDestacados(limite = 8): Promise<Producto[]> {
    return this.listarHomeNuevos(limite);
  }

  private static ordenarHome(lista: Producto[]): Producto[] {
    return [...lista].sort((a, b) => {
      const oa = a.home_orden ?? 9999;
      const ob = b.home_orden ?? 9999;
      if (oa !== ob) return oa - ob;
      return a.detalle.localeCompare(b.detalle, 'es');
    });
  }

  private static async listarPorHomeFlag(
    flag: 'home_nuevos' | 'home_mas_vendido',
    limite: number
  ): Promise<Producto[]> {
    if (!isSupabaseConfigured) return [];
    if (homeDestacadosDisponible === false) return [];

    const { data, error } = await supabase
      .from('productos')
      .select(COLS_TIENDA)
      .eq('activo', true)
      .eq(flag, true)
      .order('home_orden', { ascending: true, nullsFirst: false })
      .order(COL_DESCRIPCION, { ascending: true })
      .limit(limite);

    if (error) {
      if (isMissingColumnError(error)) {
        homeDestacadosDisponible = false;
        return [];
      }
      throw new Error(error.message);
    }
    homeDestacadosDisponible = true;
    return this.ordenarHome((data || []).map((r) => mapRow(r as Record<string, unknown>)));
  }

  /** Bloque "Nuevos productos" del inicio */
  static async listarHomeNuevos(limite = HOME_DESTACADOS.nuevosMax): Promise<Producto[]> {
    const seleccionados = await this.listarPorHomeFlag('home_nuevos', limite);
    if (seleccionados.length > 0) return seleccionados;
    const { productos } = await this.listar(1, { orden: 'default' });
    return productos.slice(0, limite);
  }

  /** Bloque "Equipamiento profesional más vendido" del inicio */
  static async listarHomeMasVendidos(limite = HOME_DESTACADOS.masVendidosMax): Promise<Producto[]> {
    const seleccionados = await this.listarPorHomeFlag('home_mas_vendido', limite);
    if (seleccionados.length > 0) return seleccionados;
    const { productos } = await this.listar(1, { orden: 'default' });
    return productos.slice(HOME_DESTACADOS.nuevosMax, HOME_DESTACADOS.nuevosMax + limite);
  }

  static async rangoPrecios(): Promise<{ min: number; max: number }> {
    if (!isSupabaseConfigured) {
      const precios = DEMO_PRODUCTOS.map((p) => p.precio);
      return { min: Math.min(...precios), max: Math.max(...precios) };
    }
    const base = () => supabase.from('productos').select('precio').eq('activo', true);
    const { data, error } = await base().order('precio', { ascending: true }).limit(1);
    const { data: maxData, error: maxErr } = await base()
      .order('precio', { ascending: false })
      .limit(1);
    if (error || maxErr) return { min: 0, max: 10_000_000 };
    const min = Number(data?.[0]?.precio) || 0;
    const max = Number(maxData?.[0]?.precio) || 10_000_000;
    return { min, max };
  }

  static async categoriasConConteo(): Promise<{ nombre: string; count: number }[]> {
    if (!isSupabaseConfigured) {
      const map = new Map<string, number>();
      for (const p of DEMO_PRODUCTOS) {
        const cat = p.categoria || 'General';
        map.set(cat, (map.get(cat) || 0) + 1);
      }
      return [...map.entries()].map(([nombre, count]) => ({ nombre, count }));
    }
    if (categoriasCache && Date.now() - categoriasCache.ts < CATEGORIAS_CACHE_MS) {
      return categoriasCache.data;
    }
    const { data, error } = await supabase.from('productos').select('categoria, marca');
    if (error) return [];
    const map = new Map<string, number>();
    for (const row of data || []) {
      const cat =
        (row.categoria as string)?.trim() ||
        (row.marca as string)?.trim() ||
        'Sin categoría';
      map.set(cat, (map.get(cat) || 0) + 1);
    }
    const resultado = [...map.entries()]
      .map(([nombre, count]) => ({ nombre, count }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    categoriasCache = { data: resultado, ts: Date.now() };
    return resultado;
  }

  static productoAgotado(p: Producto): boolean {
    return p.stock != null && p.stock <= 0;
  }

  static async obtenerPorSlug(slug: string): Promise<Producto | null> {
    if (!isSupabaseConfigured) {
      return DEMO_PRODUCTOS.find((p) => p.slug === slug) ?? null;
    }
    let { data, error } = await supabase
      .from('productos')
      .select(COLS_DETALLE)
      .eq('slug', slug)
      .eq('activo', true)
      .maybeSingle();
    if (error?.code === '42703' && error.message.includes('descripcion')) {
      const r = await supabase
        .from('productos')
        .select(COLS_TIENDA.replace(',descripcion', ''))
        .eq('slug', slug)
        .eq('activo', true)
        .maybeSingle();
      data = r.data;
      error = r.error;
    }
    if (error) throw new Error(error.message);
    return data ? mapRow(data as Record<string, unknown>) : null;
  }

  static async obtenerPorId(id: string): Promise<Producto | null> {
    if (!isSupabaseConfigured) {
      return DEMO_PRODUCTOS.find((p) => p.id === id) ?? null;
    }
    const { data, error } = await supabase
      .from('productos')
      .select(COLS_DETALLE)
      .eq('id', id)
      .eq('activo', true)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapRow(data as Record<string, unknown>) : null;
  }

  static async relacionados(producto: Producto, limite = 4): Promise<Producto[]> {
    if (!isSupabaseConfigured) {
      return DEMO_PRODUCTOS.filter((p) => p.id !== producto.id).slice(0, limite);
    }
    let q = supabase
      .from('productos')
      .select(COLS_TIENDA)
      .eq('activo', true)
      .neq('id', producto.id)
      .limit(limite);
    if (producto.categoria) {
      q = q.eq('categoria', producto.categoria);
    }
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    const lista = (data || []).map((r) => mapRow(r as Record<string, unknown>));
    if (lista.length >= limite) return lista;
    const { data: extra } = await supabase
      .from('productos')
      .select(COLS_TIENDA)
      .eq('activo', true)
      .neq('id', producto.id)
      .limit(limite - lista.length);
    const ids = new Set(lista.map((p) => p.id));
    for (const row of extra || []) {
      const p = mapRow(row as Record<string, unknown>);
      if (!ids.has(p.id)) lista.push(p);
    }
    return lista.slice(0, limite);
  }
}
