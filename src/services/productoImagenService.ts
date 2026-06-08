import { supabase, isSupabaseConfigured } from '../supabaseClient';
import { slugify } from '../utils/format';

export const BUCKET_PRODUCTOS = 'productos';
const MAX_BYTES = 5 * 1024 * 1024;
const EXT_PERMITIDAS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif']);
const MIME_PERMITIDOS = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

export type ImagenBiblioteca = {
  url: string;
  nombre: string;
  origen: 'storage' | 'producto';
};

function extensionDesdeNombre(nombre: string): string {
  const m = nombre.toLowerCase().match(/\.[a-z0-9]+$/);
  return m ? m[0] : '';
}

function extensionDesdeArchivo(file: File): string {
  const porNombre = extensionDesdeNombre(file.name);
  if (porNombre && EXT_PERMITIDAS.has(porNombre)) return porNombre;
  const map: Record<string, string> = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'image/gif': '.gif',
    'image/avif': '.avif',
  };
  return map[file.type] ?? '.jpg';
}

export function urlPublicaStorage(ruta: string): string {
  const { data } = supabase.storage.from(BUCKET_PRODUCTOS).getPublicUrl(ruta);
  return data.publicUrl;
}

export function validarArchivoImagen(file: File): string | null {
  if (!MIME_PERMITIDOS.has(file.type) && !EXT_PERMITIDAS.has(extensionDesdeNombre(file.name))) {
    return 'Formato no permitido. Usá JPG, PNG, WebP, GIF o AVIF.';
  }
  if (file.size > MAX_BYTES) {
    return 'La imagen no puede superar 5 MB.';
  }
  return null;
}

export async function subirImagenProducto(file: File, slugBase: string): Promise<string> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase no está configurado.');
  }
  const errorVal = validarArchivoImagen(file);
  if (errorVal) throw new Error(errorVal);

  const base = slugify(slugBase) || 'producto';
  const ext = extensionDesdeArchivo(file);
  const ruta = `${base}-${Date.now()}${ext}`;

  const { error } = await supabase.storage.from(BUCKET_PRODUCTOS).upload(ruta, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type || undefined,
  });

  if (error) {
    if (error.message.toLowerCase().includes('policy') || error.message.includes('403')) {
      throw new Error(
        'Sin permiso para subir. Iniciá sesión como admin y ejecutá supabase/STORAGE_PRODUCTOS_ADMIN.sql en Supabase.'
      );
    }
    throw error;
  }

  return urlPublicaStorage(ruta);
}

export async function listarImagenesStorage(pagina = 0, porPagina = 48): Promise<{
  items: ImagenBiblioteca[];
  hayMas: boolean;
}> {
  if (!isSupabaseConfigured) return { items: [], hayMas: false };

  const offset = pagina * porPagina;
  const { data, error } = await supabase.storage.from(BUCKET_PRODUCTOS).list('', {
    limit: porPagina,
    offset,
    sortBy: { column: 'created_at', order: 'desc' },
  });

  if (error) throw error;

  const items: ImagenBiblioteca[] = [];
  for (const obj of data ?? []) {
    if (!obj.name) continue;
    const ext = extensionDesdeNombre(obj.name);
    if (!EXT_PERMITIDAS.has(ext)) continue;
    items.push({
      nombre: obj.name,
      url: urlPublicaStorage(obj.name),
      origen: 'storage',
    });
  }

  return { items, hayMas: (data?.length ?? 0) >= porPagina };
}

export async function listarImagenesEnProductos(): Promise<ImagenBiblioteca[]> {
  if (!isSupabaseConfigured) return [];

  const { data, error } = await supabase
    .from('productos')
    .select('imagen_url')
    .not('imagen_url', 'is', null)
    .limit(2000);

  if (error) throw error;

  const visto = new Set<string>();
  const items: ImagenBiblioteca[] = [];
  for (const row of data ?? []) {
    const url = (row.imagen_url as string)?.trim();
    if (!url || visto.has(url)) continue;
    visto.add(url);
    const nombre = url.split('/').pop()?.split('?')[0] || url;
    items.push({ url, nombre, origen: 'producto' });
  }

  return items.sort((a, b) => a.nombre.localeCompare(b.nombre));
}
