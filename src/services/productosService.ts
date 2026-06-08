import { supabase } from '../supabaseClient';
import { supabaseRequestLog } from '../utils/supabaseRequestLog';
import type {
  Producto,
  ProductoFormData,
  ProductoInput,
  ProductoOrden,
  ProductoUpdate,
} from '../types/producto';
import { slugify } from '../utils/format';
import { isMissingColumnError } from '../utils/supabaseSchema';
import { limpiarTextoEncoding } from '../utils/textEncoding';

function limpiarCampoTexto(val: string | null | undefined): string | undefined {
  if (val == null || val === '') return undefined;
  const s = limpiarTextoEncoding(val);
  return s || undefined;
}

function armarSlugSeguro(detalle: string, sku?: string): string {
  const base = slugify(detalle);
  const skuNorm = sku?.trim() ? slugify(sku) : '';
  if (!skuNorm) return base;
  return `${base}-${skuNorm}`.slice(0, 80);
}

function skuClave(sku: string): string {
  return sku.trim().toLowerCase();
}

function skuDeFilaCsv(fila: ProductoCsvFila): string | undefined {
  const s = (fila.sku || fila.codigo_original)?.trim();
  return s || undefined;
}

function esErrorSkuDuplicadoDb(msg: string): boolean {
  return /productos_sku_unique_idx|duplicate key|unique constraint/i.test(msg);
}
import {
  normalizarDetalleProducto,
  type ProductoCsvFila,
} from '../utils/productosCsv';

export interface ImportarProductosCsvResult {
  actualizados: number;
  creados: number;
  omitidos: number;
  errores: string[];
  erroresDetallados: { fila: number | null; motivo: string; sku?: string; detalle?: string }[];
}

export interface ImportCsvProgress {
  total: number;
  procesadas: number;
  porcentaje: number;
  actualizados: number;
  creados: number;
  omitidos: number;
  etapa: 'preparando' | 'actualizando' | 'creando' | 'finalizado';
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Schema de la tabla productos en Supabase:
 * - false = tabla con columnas (detalle, marca, precio) – lo que usa la UI.
 * - true  = tabla con (nombre, codigo, precio) como en REMITOS_DATABASE_SCHEMA.sql.
 * Si ves 400 "column detalle does not exist", poné true y redeploy.
 */
const USE_TABLA_NOMBRE = false;

const COL_DESCRIPCION = USE_TABLA_NOMBRE ? 'nombre' : 'detalle';

export class ProductosService {
  /** Tamaño de página para evitar el límite de 1000 de Supabase */
  private static readonly LIMITE_PAGINA = 1000;
  /** Máximo de páginas (evitar tormenta de requests y timeouts) */
  private static readonly MAX_PAGINAS = 10;
  /** Pausa entre páginas para no saturar Supabase (ms) */
  private static readonly DELAY_ENTRE_PAGINAS_MS = 400;
  /** Importación CSV: filas por request (upsert / insert) */
  private static readonly LOTE_CSV = 50;
  private static readonly DELAY_ENTRE_LOTES_CSV_MS = 250;

  /** Tamaño de página por defecto en la UI (paginación) */
  static readonly PAGINA_UI = 100;

  /**
   * Obtener una página de productos (para listado con "Cargar más").
   * @param desde índice desde (0-based)
   * @param limite cantidad por página (ej. 100)
   * @returns productos de esa página; si devuelve menos que limite, no hay más.
   */
  static async obtenerPaginado(
    desde: number,
    limite: number,
    orden: ProductoOrden = { campo: 'detalle', asc: true }
  ): Promise<Producto[]> {
    const colOrden = orden.campo === 'detalle' && USE_TABLA_NOMBRE ? 'nombre' : orden.campo;
    const { data, error } = await supabase
      .from('productos')
      .select('*')
      .order(colOrden, { ascending: orden.asc, nullsFirst: false })
      .range(desde, desde + limite - 1);

    if (error) {
      console.error('Error al obtener productos (paginado):', error);
      throw new Error(`Error al obtener productos: ${error.message}`);
    }

    return (data || []).map((row) => this.mapRowToProducto(row));
  }

  /**
   * Obtener todos los productos (pagina con delay entre requests para no saturar).
   * Se usa para export/borrar todo; en la UI usá obtenerPaginado + "Cargar más".
   */
  static async obtenerTodos(): Promise<Producto[]> {
    const todos: Producto[] = [];
    let desde = 0;
    let paginas = 0;

    while (paginas < this.MAX_PAGINAS) {
      const { data, error } = await supabase
        .from('productos')
        .select('*')
        .order(COL_DESCRIPCION, { ascending: true })
        .range(desde, desde + this.LIMITE_PAGINA - 1);

      if (error) {
        console.error('Error al obtener productos:', error);
        throw new Error(`Error al obtener productos: ${error.message}`);
      }

      const fila = (data || []).map((row) => this.mapRowToProducto(row));
      todos.push(...fila);
      if (fila.length < this.LIMITE_PAGINA) break;
      desde += this.LIMITE_PAGINA;
      paginas++;
      await delay(this.DELAY_ENTRE_PAGINAS_MS);
    }

    return todos;
  }

  /** Mapea fila de DB a Producto (soporta columna nombre o detalle). Normaliza precio y fecha para evitar NaN/Invalid Date. */
  private static mapRowToProducto(row: Record<string, unknown>): Producto {
    const detalle = limpiarTextoEncoding((row.detalle ?? row.nombre ?? '') as string);
    const marca = limpiarCampoTexto(row.marca as string | undefined);
    const precioRaw = row.precio != null ? Number(row.precio) : NaN;
    const precio = Number.isFinite(precioRaw) ? precioRaw : 0;
    const created_at = (row.created_at as string) ?? '';
    return {
      id: row.id as string,
      detalle,
      marca: marca || undefined,
      precio,
      created_at,
      categoria: limpiarCampoTexto(row.categoria as string),
      imagen_url: (row.imagen_url as string) || undefined,
      activo: row.activo !== false,
      stock: row.stock != null ? Number(row.stock) : null,
      slug: (row.slug as string) || undefined,
      sku: (row.sku as string) || undefined,
      descripcion: limpiarCampoTexto(row.descripcion as string),
      home_nuevos: row.home_nuevos === true,
      home_mas_vendido: row.home_mas_vendido === true,
      home_orden: row.home_orden != null ? Number(row.home_orden) : null,
    };
  }

  static async obtenerPorId(id: string): Promise<Producto | null> {
    const { data, error } = await supabase.from('productos').select('*').eq('id', id).single();
    if (error) {
      if (error.code === 'PGRST116') return null;
      throw new Error(error.message);
    }
    return data ? this.mapRowToProducto(data as Record<string, unknown>) : null;
  }

  /** Busca por SKU exacto (trim). */
  static async obtenerPorSku(sku: string): Promise<Producto | null> {
    const limpio = sku.trim();
    if (!limpio) return null;
    const { data, error } = await supabase
      .from('productos')
      .select('*')
      .eq('sku', limpio)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? this.mapRowToProducto(data as Record<string, unknown>) : null;
  }

  /**
   * Buscar productos por texto en todo el catálogo (con paginación).
   * @param termino texto a buscar en detalle y marca
   * @param limite máximo de resultados por página (default 100)
   * @param desde índice desde (0-based) para paginar
   */
  static async buscar(
    termino: string,
    limite = 100,
    desde = 0,
    orden: ProductoOrden = { campo: 'detalle', asc: true }
  ): Promise<Producto[]> {
    const filter = USE_TABLA_NOMBRE
      ? `nombre.ilike.%${termino}%`
      : `detalle.ilike.%${termino}%,marca.ilike.%${termino}%,slug.ilike.%${termino}%,sku.ilike.%${termino}%`;
    const colOrden = orden.campo === 'detalle' && USE_TABLA_NOMBRE ? 'nombre' : orden.campo;
    const { data, error } = await supabase
      .from('productos')
      .select('*')
      .or(filter)
      .order(colOrden, { ascending: orden.asc, nullsFirst: false })
      .range(desde, desde + limite - 1);

    if (error) {
      console.error('Error al buscar productos:', error);
      throw new Error(`Error al buscar productos: ${error.message}`);
    }

    return (data || []).map((row) => this.mapRowToProducto(row));
  }

  /**
   * Payload para insert: solo columnas que acepta la tabla (evitar 400 por columnas de más o nombres distintos).
   */
  private static payloadParaInsert(input: ProductoInput | ProductoFormData): Record<string, unknown> {
    if (USE_TABLA_NOMBRE) {
      return { nombre: input.detalle.trim(), precio: Number(input.precio) };
    }
    const full = input as ProductoFormData;
    const skuLimpio = full.sku?.trim() || null;
    return {
      detalle: limpiarTextoEncoding(input.detalle),
      marca: limpiarCampoTexto(full.marca) || null,
      precio: Number(input.precio),
      categoria: limpiarCampoTexto(full.categoria) || null,
      descripcion: limpiarCampoTexto(full.descripcion) || null,
      stock: full.stock ?? null,
      activo: full.activo !== false,
      slug: full.slug?.trim() || armarSlugSeguro(input.detalle, skuLimpio || undefined),
      sku: skuLimpio,
      imagen_url: full.imagen_url?.trim() || null,
    };
  }

  /**
   * Crear un nuevo producto
   */
  static async crear(productoData: ProductoInput | ProductoFormData): Promise<Producto> {
    const full = productoData as ProductoFormData;
    const skuLimpio = full.sku?.trim();
    if (skuLimpio) {
      const existente = await this.obtenerPorSku(skuLimpio);
      if (existente) {
        throw new Error(
          `Ya existe un producto con el SKU "${skuLimpio}" (${existente.detalle}). Usá otro SKU o editá ese producto.`
        );
      }
    }

    const payload = this.payloadParaInsert(productoData);
    const { data, error } = await supabase
      .from('productos')
      .insert([payload])
      .select()
      .single();

    if (error) {
      const errDetail = {
        message: error.message,
        details: (error as { details?: string }).details,
        hint: (error as { hint?: string }).hint,
        code: (error as { code?: string }).code,
      };
      console.error('Error al crear producto (PostgREST):', errDetail, 'Payload enviado:', payload);
      if (error.code === '42501' || error.message.includes('row-level security')) {
        throw new Error(
          'Sin permiso para crear productos. Ejecutá supabase/TIENDA_SCHEMA.sql (política Admin) y verificá que tu usuario tenga role admin en profiles.'
        );
      }
      if (error.message.includes('descripcion')) {
        throw new Error(
          'Falta la columna descripcion en Supabase. Ejecutá supabase/PRODUCTO_DESCRIPCION.sql en el SQL Editor.'
        );
      }
      if (error.message.includes('sku') && !esErrorSkuDuplicadoDb(error.message)) {
        throw new Error(
          'Falta la columna sku en Supabase. Ejecutá supabase/PRODUCTO_SKU.sql en el SQL Editor.'
        );
      }
      if (esErrorSkuDuplicadoDb(error.message)) {
        throw new Error(
          `Ya existe un producto con el SKU "${skuLimpio ?? ''}". No se pueden duplicar SKU.`
        );
      }
      throw new Error(`Error al crear producto: ${error.message}`);
    }

    return this.mapRowToProducto(data as Record<string, unknown>);
  }

  /**
   * Payload para update: solo columnas permitidas (no id ni created_at)
   */
  private static payloadParaUpdate(input: Partial<ProductoFormData>): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    if (input.detalle !== undefined) {
      const detalle = limpiarTextoEncoding(input.detalle);
      if (USE_TABLA_NOMBRE) out.nombre = detalle;
      else out.detalle = detalle;
    }
    if (!USE_TABLA_NOMBRE && input.marca !== undefined) out.marca = limpiarCampoTexto(input.marca) || null;
    if (input.precio !== undefined) out.precio = Number(input.precio);
    if (input.activo !== undefined) out.activo = input.activo;
    if (input.stock !== undefined) out.stock = input.stock;
    if (input.categoria !== undefined) out.categoria = limpiarCampoTexto(input.categoria) || null;
    if (input.imagen_url !== undefined) out.imagen_url = input.imagen_url || null;
    if (input.slug !== undefined) out.slug = input.slug?.trim() || null;
    if (input.sku !== undefined) out.sku = input.sku?.trim() || null;
    if (input.descripcion !== undefined) out.descripcion = limpiarCampoTexto(input.descripcion) || null;
    if (input.home_nuevos !== undefined) out.home_nuevos = input.home_nuevos;
    if (input.home_mas_vendido !== undefined) out.home_mas_vendido = input.home_mas_vendido;
    if (input.home_orden !== undefined) out.home_orden = input.home_orden;
    return out;
  }

  /** Productos marcados para la página de inicio (admin). */
  static async listarHomeDestacados(): Promise<{ nuevos: Producto[]; masVendidos: Producto[] }> {
    const { data, error } = await supabase
      .from('productos')
      .select('*')
      .or('home_nuevos.eq.true,home_mas_vendido.eq.true');

    if (error) {
      if (isMissingColumnError(error)) {
        throw new Error(
          'Faltan columnas de destacados en Supabase. Ejecutá supabase/HOME_DESTACADOS.sql en el SQL Editor.'
        );
      }
      throw new Error(error.message);
    }

    const ordenar = (lista: Producto[]) =>
      [...lista].sort((a, b) => {
        const oa = a.home_orden ?? 9999;
        const ob = b.home_orden ?? 9999;
        if (oa !== ob) return oa - ob;
        return a.detalle.localeCompare(b.detalle, 'es');
      });

    const todos = (data || []).map((row) => this.mapRowToProducto(row as Record<string, unknown>));
    return {
      nuevos: ordenar(todos.filter((p) => p.home_nuevos)),
      masVendidos: ordenar(todos.filter((p) => p.home_mas_vendido)),
    };
  }

  static async actualizarHomeDestacado(
    id: string,
    patch: Pick<ProductoFormData, 'home_nuevos' | 'home_mas_vendido' | 'home_orden'>
  ): Promise<Producto> {
    return this.actualizar({ id, ...patch });
  }

  /** Fila completa para upsert por lote (evita nullear columnas no enviadas). */
  private static filaUpsertDesdeCsv(existente: Producto, fila: ProductoCsvFila): Record<string, unknown> {
    const precio = fila.precio ?? existente.precio;
    return {
      id: existente.id,
      detalle: limpiarTextoEncoding(fila.detalle?.trim() || existente.detalle),
      marca: fila.marca !== undefined ? limpiarCampoTexto(fila.marca) || null : existente.marca || null,
      precio: Number(precio),
      categoria:
        fila.categoria !== undefined
          ? limpiarCampoTexto(fila.categoria) || null
          : existente.categoria || null,
      stock: fila.stock !== undefined ? fila.stock : (existente.stock ?? null),
      activo: fila.activo !== undefined ? fila.activo : existente.activo !== false,
      sku: (fila.sku !== undefined ? fila.sku?.trim() : existente.sku) || null,
      slug: existente.slug || slugify(fila.detalle?.trim() || existente.detalle),
      imagen_url: existente.imagen_url || null,
      descripcion: existente.descripcion || null,
    };
  }

  private static async upsertLoteCsv(lote: Record<string, unknown>[]): Promise<void> {
    if (lote.length === 0) return;
    const { error } = await supabase.from('productos').upsert(lote, { onConflict: 'id' });
    if (error) {
      throw new Error(error.message);
    }
  }

  private static async insertarLoteCsv(lote: Record<string, unknown>[]): Promise<Producto[]> {
    if (lote.length === 0) return [];
    const { data, error } = await supabase.from('productos').insert(lote).select();
    if (error) {
      throw new Error(error.message);
    }
    return (data || []).map((row) => this.mapRowToProducto(row as Record<string, unknown>));
  }

  /**
   * Actualiza productos existentes desde CSV (coincide por ID, luego SKU, luego nombre exacto).
   * No crea duplicados salvo que crearSiNoExiste sea true. Usa lotes para no superar el límite de requests.
   */
  /** Catálogo mínimo para matchear CSV (1 request si hay menos de 10k productos). */
  private static async obtenerIndiceParaImportCsv(): Promise<Producto[]> {
    const { data, error } = await supabase
      .from('productos')
      .select(
        'id,detalle,marca,precio,sku,categoria,stock,activo,slug,imagen_url,descripcion,created_at'
      )
      .order(COL_DESCRIPCION, { ascending: true })
      .range(0, 9999);

    if (error) {
      throw new Error(`Error al leer catálogo para importar: ${error.message}`);
    }
    return (data || []).map((row) => this.mapRowToProducto(row as Record<string, unknown>));
  }

  static async importarActualizarDesdeCsv(
    filas: ProductoCsvFila[],
    opciones: { crearSiNoExiste?: boolean; onProgress?: (p: ImportCsvProgress) => void } = {}
  ): Promise<ImportarProductosCsvResult> {
    supabaseRequestLog.setImportacionMasivaActiva(true);
    try {
      return await this.importarActualizarDesdeCsvInterno(filas, opciones);
    } finally {
      supabaseRequestLog.setImportacionMasivaActiva(false);
    }
  }

  private static async importarActualizarDesdeCsvInterno(
    filas: ProductoCsvFila[],
    opciones: { crearSiNoExiste?: boolean; onProgress?: (p: ImportCsvProgress) => void } = {}
  ): Promise<ImportarProductosCsvResult> {
    const todos = await this.obtenerIndiceParaImportCsv();
    const porId = new Map(todos.map((p) => [p.id, p]));
    const porSku = new Map<string, Producto>();
    const porDetalle = new Map<string, Producto>();
    for (const p of todos) {
      if (p.sku?.trim()) porSku.set(p.sku.trim().toLowerCase(), p);
      const nd = normalizarDetalleProducto(p.detalle);
      if (nd && !porDetalle.has(nd)) porDetalle.set(nd, p);
    }

    let actualizados = 0;
    let creados = 0;
    let omitidos = 0;
    const errores: string[] = [];
    const erroresDetallados: { fila: number | null; motivo: string; sku?: string; detalle?: string }[] = [];
    const crearSiNoExiste = opciones.crearSiNoExiste === true;
    const total = filas.length;
    let procesadas = 0;
    const onProgress = opciones.onProgress;
    const reportar = (etapa: ImportCsvProgress['etapa']) => {
      if (!onProgress) return;
      const porcentaje = total > 0 ? Math.min(100, Math.round((procesadas / total) * 100)) : 100;
      onProgress({ total, procesadas, porcentaje, actualizados, creados, omitidos, etapa });
    };

    reportar('preparando');

    const pendienteUpsert: Record<string, unknown>[] = [];
    const pendienteInsert: Record<string, unknown>[] = [];
    const metadatosInsert: { numFila: number; fila: ProductoCsvFila }[] = [];
    /** SKU ya asignado a un alta pendiente en este CSV (evita duplicar antes del insert en lote) */
    const skusReservadosAltaCsv = new Map<string, number>();

    const registrarOmitido = (
      numFila: number,
      fila: ProductoCsvFila,
      motivo: string,
      etapa: ImportCsvProgress['etapa'] = 'preparando'
    ) => {
      omitidos++;
      errores.push(`Fila ${numFila}: ${motivo}`);
      erroresDetallados.push({
        fila: numFila,
        motivo,
        sku: skuDeFilaCsv(fila),
        detalle: fila.detalle || undefined,
      });
      procesadas++;
      reportar(etapa);
    };

    const resolverExistente = (fila: ProductoCsvFila): Producto | undefined => {
      if (fila.id) {
        const porUuid = porId.get(fila.id.trim());
        if (porUuid) return porUuid;
      }
      if (fila.sku) {
        const p = porSku.get(fila.sku.trim().toLowerCase());
        if (p) return p;
      }
      if (fila.codigo_original) {
        const p = porSku.get(fila.codigo_original.trim().toLowerCase());
        if (p) return p;
      }
      if (fila.detalle) {
        return porDetalle.get(normalizarDetalleProducto(fila.detalle));
      }
      return undefined;
    };

    for (let i = 0; i < filas.length; i++) {
      const fila = filas[i];
      const numFila = i + 2;
      const existente = resolverExistente(fila);

      if (!existente) {
        if (crearSiNoExiste && fila.detalle && fila.precio != null && fila.precio >= 0) {
          const skuNuevo = skuDeFilaCsv(fila);
          if (skuNuevo) {
            const clave = skuClave(skuNuevo);
            const enCatalogo = porSku.get(clave);
            if (enCatalogo) {
              registrarOmitido(
                numFila,
                fila,
                `no se creó: el SKU "${skuNuevo}" ya pertenece a otro producto (${enCatalogo.detalle})`
              );
              continue;
            }
            const filaPrev = skusReservadosAltaCsv.get(clave);
            if (filaPrev != null) {
              registrarOmitido(
                numFila,
                fila,
                `no se creó: el SKU "${skuNuevo}" ya aparece en la fila ${filaPrev} de este CSV`
              );
              continue;
            }
            skusReservadosAltaCsv.set(clave, numFila);
          }

          pendienteInsert.push(
            this.payloadParaInsert({
              detalle: fila.detalle,
              marca: fila.marca,
              precio: fila.precio,
              sku: fila.sku || fila.codigo_original,
              categoria: fila.categoria,
              stock: fila.stock,
            })
          );
          metadatosInsert.push({ numFila, fila });
        } else {
          const motivo = 'producto no encontrado (usá IdArticulo/SKU o activá crear nuevos)';
          registrarOmitido(numFila, fila, motivo);
        }
        continue;
      }

      const precio = fila.precio ?? existente.precio;
      if (precio < 0 || Number.isNaN(precio)) {
        registrarOmitido(numFila, fila, 'precio inválido');
        continue;
      }

      const skuFila = skuDeFilaCsv(fila);
      if (skuFila) {
        const clave = skuClave(skuFila);
        const otro = porSku.get(clave);
        if (otro && otro.id !== existente.id) {
          registrarOmitido(
            numFila,
            fila,
            `no se actualizó: el SKU "${skuFila}" ya pertenece a otro producto (${otro.detalle})`
          );
          continue;
        }
      }

      pendienteUpsert.push(this.filaUpsertDesdeCsv(existente, fila));
    }

    for (let i = 0; i < pendienteUpsert.length; i += this.LOTE_CSV) {
      const lote = pendienteUpsert.slice(i, i + this.LOTE_CSV);
      try {
        await this.upsertLoteCsv(lote);
        actualizados += lote.length;
      } catch (err) {
        omitidos += lote.length;
        const msg = err instanceof Error ? err.message : 'error en lote';
        errores.push(`Lote ${Math.floor(i / this.LOTE_CSV) + 1} (actualizar): ${msg}`);
        for (const row of lote) {
          erroresDetallados.push({
            fila: null,
            motivo: `error al actualizar lote: ${msg}`,
            sku: typeof row.sku === 'string' ? row.sku : undefined,
            detalle: typeof row.detalle === 'string' ? row.detalle : undefined,
          });
        }
      }
      procesadas += lote.length;
      reportar('actualizando');
      if (i + this.LOTE_CSV < pendienteUpsert.length) {
        await delay(this.DELAY_ENTRE_LOTES_CSV_MS);
      }
    }

    for (let i = 0; i < pendienteInsert.length; i += this.LOTE_CSV) {
      const lotePayload = pendienteInsert.slice(i, i + this.LOTE_CSV);
      const loteMeta = metadatosInsert.slice(i, i + this.LOTE_CSV);
      try {
        const nuevos = await this.insertarLoteCsv(lotePayload);
        creados += nuevos.length;
        for (const nuevo of nuevos) {
          porId.set(nuevo.id, nuevo);
          if (nuevo.sku) porSku.set(nuevo.sku.trim().toLowerCase(), nuevo);
          porDetalle.set(normalizarDetalleProducto(nuevo.detalle), nuevo);
        }
      } catch (err) {
        omitidos += lotePayload.length;
        const msg = err instanceof Error ? err.message : 'error en lote';
        const motivoSku =
          esErrorSkuDuplicadoDb(msg)
            ? 'no se creó: el SKU ya existe en otro producto del catálogo'
            : `no se pudo crear en el lote: ${msg}`;
        errores.push(`Lote ${Math.floor(i / this.LOTE_CSV) + 1} (crear): ${motivoSku}`);
        for (const { numFila, fila } of loteMeta) {
          errores.push(`Fila ${numFila}: ${motivoSku}`);
          erroresDetallados.push({
            fila: numFila,
            motivo: motivoSku,
            sku: skuDeFilaCsv(fila),
            detalle: fila?.detalle || undefined,
          });
        }
      }
      procesadas += lotePayload.length;
      reportar('creando');
      if (i + this.LOTE_CSV < pendienteInsert.length) {
        await delay(this.DELAY_ENTRE_LOTES_CSV_MS);
      }
    }

    reportar('finalizado');
    return { actualizados, creados, omitidos, errores, erroresDetallados };
  }

  /** Duplica un producto (copia de catálogo). */
  static async duplicar(id: string): Promise<Producto> {
    const { data: row, error: errGet } = await supabase.from('productos').select('*').eq('id', id).single();
    if (errGet || !row) {
      throw new Error(errGet?.message || 'Producto no encontrado');
    }
    const orig = this.mapRowToProducto(row as Record<string, unknown>);
    const baseSlug = orig.slug || slugify(orig.detalle);
    const slug = `${baseSlug}-copia-${Date.now().toString(36)}`.slice(0, 80);
    const payload: Record<string, unknown> = {
      detalle: `${orig.detalle} (copia)`,
      marca: orig.marca || null,
      precio: orig.precio,
      categoria: orig.categoria || null,
      imagen_url: orig.imagen_url || null,
      stock: orig.stock ?? null,
      activo: false,
      slug,
      sku: null,
    };
    if (USE_TABLA_NOMBRE) {
      const { detalle, ...rest } = payload;
      const { data, error } = await supabase
        .from('productos')
        .insert([{ nombre: detalle, precio: rest.precio }])
        .select()
        .single();
      if (error) throw new Error(error.message);
      return this.mapRowToProducto(data as Record<string, unknown>);
    }
    const { data, error } = await supabase.from('productos').insert([payload]).select().single();
    if (error) throw new Error(error.message);
    return this.mapRowToProducto(data as Record<string, unknown>);
  }

  /**
   * Actualizar un producto existente
   */
  static async actualizar(productoUpdate: ProductoUpdate): Promise<Producto> {
    const { id, ...rest } = productoUpdate;
    if (rest.sku !== undefined) {
      const skuLimpio = rest.sku?.trim();
      if (skuLimpio) {
        const otro = await this.obtenerPorSku(skuLimpio);
        if (otro && otro.id !== id) {
          throw new Error(
            `Ya existe un producto con el SKU "${skuLimpio}" (${otro.detalle}). Elegí otro SKU.`
          );
        }
      }
    }

    const updateData = this.payloadParaUpdate(rest);
    if (Object.keys(updateData).length === 0) {
      throw new Error('No hay campos para actualizar');
    }

    const ejecutarUpdate = async (payload: Record<string, unknown>) =>
      supabase
        .from('productos')
        .update(payload)
        .eq('id', id)
        .select()
        .single();

    let { data, error } = await ejecutarUpdate(updateData);

    const errorColumnaHome =
      !!error &&
      /home_mas_vendido|home_nuevos|home_orden|mas_vendido/i.test(error.message || '');

    if (errorColumnaHome) {
      // Compatibilidad con esquemas viejos: guardar el resto aunque no existan columnas "home_*".
      const payloadSinHome = { ...updateData };
      delete payloadSinHome.home_nuevos;
      delete payloadSinHome.home_mas_vendido;
      delete payloadSinHome.home_orden;

      if (Object.keys(payloadSinHome).length === 0) {
        throw new Error(
          'Tu base no tiene columnas de destacados del inicio. Ejecutá supabase/HOME_DESTACADOS.sql.'
        );
      }

      const retry = await ejecutarUpdate(payloadSinHome);
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      const errDetail = {
        message: error.message,
        details: (error as { details?: string }).details,
        hint: (error as { hint?: string }).hint,
        code: (error as { code?: string }).code,
      };
      console.error('Error al actualizar producto (PostgREST):', errDetail, 'Payload:', updateData);
      throw new Error(`Error al actualizar producto: ${error.message}`);
    }

    return this.mapRowToProducto(data as Record<string, unknown>);
  }

  /**
   * Eliminar un producto
   */
  static async eliminar(id: string): Promise<void> {
    const { error } = await supabase
      .from('productos')
      .delete()
      .eq('id', id)

    if (error) {
      console.error('Error al eliminar producto:', error);
      throw new Error(`Error al eliminar producto: ${error.message}`);
    }
  }

  /**
   * Eliminar todos los productos (útil para vaciar y volver a cargar).
   * Borra en lotes para evitar "Bad request" por límite de la API.
   */
  static async eliminarTodos(): Promise<number> {
    const todos = await this.obtenerTodos();
    if (todos.length === 0) return 0;
    const TAMANO_LOTE = 50;
    for (let i = 0; i < todos.length; i += TAMANO_LOTE) {
      const lote = todos.slice(i, i + TAMANO_LOTE).map((p) => p.id);
      const { error } = await supabase.from('productos').delete().in('id', lote);
      if (error) {
        console.error('Error al eliminar productos (lote):', error);
        throw new Error(`Error al eliminar productos: ${error.message}`);
      }
    }
    return todos.length;
  }
}
