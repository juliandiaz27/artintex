import type { Producto } from '../types/producto';

const KEY_PREFIX = 'at_producto_editor_';

/**
 * localStorage (no sessionStorage): sessionStorage es por pestaña y la ruedita
 * del mouse abre otra pestaña que no ve esos datos.
 */
export function guardarProductoParaEditorEnNuevaPestana(producto: Producto): void {
  try {
    localStorage.setItem(`${KEY_PREFIX}${producto.id}`, JSON.stringify(producto));
  } catch {
    /* quota / modo privado */
  }
}

export function leerProductoParaEditor(id: string): Producto | null {
  try {
    const raw = localStorage.getItem(`${KEY_PREFIX}${id}`);
    if (!raw) return null;
    return JSON.parse(raw) as Producto;
  } catch {
    return null;
  }
}

export function limpiarProductoParaEditor(id: string): void {
  try {
    localStorage.removeItem(`${KEY_PREFIX}${id}`);
  } catch {
    /* ignore */
  }
}
