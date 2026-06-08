import type { Producto } from '../types/producto';

export function productoUrl(producto: Pick<Producto, 'slug' | 'id'>): string {
  if (producto.slug) return `/producto/${encodeURIComponent(producto.slug)}`;
  return `/producto/id/${producto.id}`;
}
