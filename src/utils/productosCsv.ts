import type { Producto } from '../types/producto';
import { leerEncabezadosCsv, parsearCSV } from './csvUtils';
import { limpiarTextoEncoding } from './textEncoding';

/** Encabezados aceptados (normalizados) → campo del producto */
const ALIAS_COLUMNA: Record<string, keyof ProductoCsvFila> = {
  id: 'id',
  uuid: 'id',
  'id producto': 'id',
  /** Código interno del ERP (no es el UUID de Supabase) */
  idarticulo: 'sku',
  'id articulo': 'sku',
  sku: 'sku',
  codigo: 'sku',
  código: 'sku',
  'codigo sku': 'sku',
  'codigo producto': 'sku',
  detalle: 'detalle',
  nombre: 'detalle',
  name: 'detalle',
  producto: 'detalle',
  descripcion: 'detalle',
  'descripción': 'detalle',
  title: 'detalle',
  titulo: 'detalle',
  precio: 'precio',
  price: 'precio',
  'precio normal': 'precio',
  'regular price': 'precio',
  'precio venta': 'precio',
  'precio regular': 'precio',
  precioventafinal: 'precio',
  'precio venta final': 'precio',
  codigo_original: 'codigo_original',
  'codigo original': 'codigo_original',
  rubro: 'rubro',
  subrubro: 'subrubro',
  'sub rubro': 'subrubro',
  marca: 'marca',
  brand: 'marca',
  categoria: 'categoria',
  categoría: 'categoria',
  categorias: 'categoria',
  categorías: 'categoria',
  category: 'categoria',
  categories: 'categoria',
  stock: 'stock',
  inventario: 'stock',
  inventory: 'stock',
  activo: 'activo',
  publicado: 'activo',
  published: 'activo',
  estado: 'activo',
};

/** Fila del CSV de actualización masiva (export / import) */
export interface ProductoCsvFila {
  id?: string;
  sku?: string;
  /** Código de fabricante / alternativo (columna Codigo_Original del ERP) */
  codigo_original?: string;
  detalle?: string;
  marca?: string;
  precio?: number;
  /** Columna explícita (export panel, WooCommerce «Categorías», etc.) */
  categoria?: string;
  /** ERP: Rubro / SubRubro (se combinan en resolverCategoriaCsv) */
  rubro?: string;
  subrubro?: string;
  stock?: number | null;
  activo?: boolean;
}

function esCategoriaPlaceholder(valor: string): boolean {
  const n = valor
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return (
    !n ||
    n === '-' ||
    n === 'todos' ||
    n === 'general' ||
    n === 'sin categorizar' ||
    n === 'sin categoria' ||
    n === 'uncategorized'
  );
}

/**
 * Arma la categoría final desde ERP (Rubro/SubRubro) o WooCommerce (Categorías).
 * Prioridad: columna Categorías/Categoria > SubRubro útil > Rubro > Rubro > SubRubro.
 */
export function resolverCategoriaCsv(fila: {
  categoria?: string;
  rubro?: string;
  subrubro?: string;
}): string | undefined {
  if (fila.categoria?.trim()) {
    const partes = fila.categoria
      .split(/[,>]|(?:\s*>\s*)/)
      .map((p) => p.trim())
      .filter(Boolean);
    for (const parte of partes) {
      if (!esCategoriaPlaceholder(parte)) {
        return limpiarTextoEncoding(parte);
      }
    }
    const entera = fila.categoria.trim();
    if (!esCategoriaPlaceholder(entera)) {
      return limpiarTextoEncoding(entera);
    }
  }

  const rubro = fila.rubro?.trim();
  const sub = fila.subrubro?.trim();
  const rubroOk = rubro && !esCategoriaPlaceholder(rubro);
  const subOk = sub && !esCategoriaPlaceholder(sub);

  if (subOk && rubroOk) {
    return limpiarTextoEncoding(`${rubro} > ${sub}`);
  }
  if (subOk) return limpiarTextoEncoding(sub);
  if (rubroOk) return limpiarTextoEncoding(rubro);
  return undefined;
}

export type ProductoCsvExportRow = {
  id: string;
  sku: string;
  detalle: string;
  marca: string;
  precio: number;
  categoria: string;
  stock: string;
  activo: string;
};

export const PRODUCTOS_CSV_EXPORT_COLUMNS: {
  key: keyof ProductoCsvExportRow;
  header: string;
}[] = [
  { key: 'id', header: 'ID' },
  { key: 'sku', header: 'SKU' },
  { key: 'detalle', header: 'Detalle' },
  { key: 'marca', header: 'Marca' },
  { key: 'precio', header: 'Precio' },
  { key: 'categoria', header: 'Categoria' },
  { key: 'stock', header: 'Stock' },
  { key: 'activo', header: 'Activo' },
];

export function productoParaCsvExport(p: Producto): ProductoCsvExportRow {
  return {
    id: p.id,
    sku: p.sku ?? '',
    detalle: p.detalle,
    marca: p.marca ?? '',
    precio: p.precio,
    categoria: p.categoria ?? '',
    stock: p.stock != null ? String(p.stock) : '',
    activo: p.activo !== false ? 'Si' : 'No',
  };
}

function normalizarDetalle(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parsePrecioCsv(valor: unknown): number | null {
  if (valor === null || valor === undefined || valor === '') return null;
  if (typeof valor === 'number' && Number.isFinite(valor)) return valor;
  let s = String(valor).trim().replace(/[^\d,.\-]/g, '');
  if (!s) return null;
  if (s.includes(',') && s.includes('.')) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (s.includes(',')) {
    s = s.replace(',', '.');
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function parseActivoCsv(valor: unknown): boolean | undefined {
  if (valor === null || valor === undefined || valor === '') return undefined;
  const s = String(valor).trim().toLowerCase();
  if (['si', 'sí', 's', '1', 'true', 'publicado', 'publish', 'yes'].includes(s)) return true;
  if (['no', 'n', '0', 'false', 'borrador', 'draft'].includes(s)) return false;
  return undefined;
}

function parseStockCsv(valor: unknown): number | null | undefined {
  if (valor === null || valor === undefined || String(valor).trim() === '') return undefined;
  const n = parsePrecioCsv(valor);
  if (n === null || n < 0) return undefined;
  return Math.floor(n);
}

function armarMapeoDesdeEncabezados(headers: string[], normalized: string[]) {
  const keysUsadas = new Set<keyof ProductoCsvFila>();
  const mapeo: { csvHeader: string; key: keyof ProductoCsvFila; required?: boolean }[] = [];

  normalized.forEach((norm, i) => {
    const key = ALIAS_COLUMNA[norm];
    if (!key || keysUsadas.has(key)) return;
    keysUsadas.add(key);
    mapeo.push({ csvHeader: headers[i], key, required: false });
  });

  return { mapeo, keysUsadas };
}

export function parsearFilasProductoCsv(contenido: string): ProductoCsvFila[] {
  const { headers, normalized } = leerEncabezadosCsv(contenido);
  const { mapeo, keysUsadas } = armarMapeoDesdeEncabezados(headers, normalized);

  if (mapeo.length === 0) {
    throw new Error(
      `No se reconocieron columnas en el CSV. Encabezados encontrados: ${headers.join(', ')}. ` +
        'Usá el botón Exportar CSV del panel o columnas como ID, SKU, Detalle/Nombre y Precio.'
    );
  }

  const puedeActualizar = keysUsadas.has('id') || keysUsadas.has('sku');
  const puedeAltaSinId = keysUsadas.has('detalle') && keysUsadas.has('precio');

  if (!puedeActualizar && !puedeAltaSinId) {
    const faltan: string[] = [];
    if (!keysUsadas.has('id') && !keysUsadas.has('sku')) {
      faltan.push('ID o SKU (para actualizar productos existentes)');
    }
    if (!keysUsadas.has('detalle')) faltan.push('Detalle o Nombre');
    if (!keysUsadas.has('precio')) faltan.push('Precio');
    throw new Error(
      `Faltan columnas requeridas: ${faltan.join('; ')}. Encabezados en tu archivo: ${headers.join(', ')}.`
    );
  }

  if (!puedeActualizar) {
    for (const col of mapeo) {
      if (col.key === 'detalle' || col.key === 'precio') col.required = true;
    }
  }

  const raw = parsearCSV<Record<string, unknown>>(contenido, mapeo);

  return raw.map((row) => {
    const rubro = row.rubro ? limpiarTextoEncoding(String(row.rubro)) : undefined;
    const subrubro = row.subrubro ? limpiarTextoEncoding(String(row.subrubro)) : undefined;
    const categoriaRaw = row.categoria ? limpiarTextoEncoding(String(row.categoria)) : undefined;
    const categoria = resolverCategoriaCsv({
      categoria: categoriaRaw,
      rubro,
      subrubro,
    });

    return {
      id: row.id ? String(row.id).trim() : undefined,
      sku: row.sku ? String(row.sku).trim() : undefined,
      codigo_original: row.codigo_original ? String(row.codigo_original).trim() : undefined,
      detalle: row.detalle ? limpiarTextoEncoding(String(row.detalle)) : undefined,
      marca: row.marca ? limpiarTextoEncoding(String(row.marca)) : undefined,
      precio: parsePrecioCsv(row.precio) ?? undefined,
      categoria,
      rubro,
      subrubro,
      stock: parseStockCsv(row.stock),
      activo: parseActivoCsv(row.activo),
    };
  });
}

export function normalizarDetalleProducto(texto: string): string {
  return normalizarDetalle(texto);
}
