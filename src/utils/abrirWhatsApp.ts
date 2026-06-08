/**
 * Safari/iOS bloquea window.open() si no ocurre en el mismo tick del click del usuario.
 * Abrimos una ventana en blanco de forma síncrona y navegamos después de guardar el pedido.
 */
export function prepararVentanaWhatsApp(): Window | null {
  try {
    return window.open('about:blank', '_blank');
  } catch {
    return null;
  }
}

/** Devuelve true si se pudo abrir/navegar; false si hay que mostrar un enlace manual. */
export function abrirUrlWhatsApp(url: string, ventanaPrevia?: Window | null): boolean {
  if (ventanaPrevia && !ventanaPrevia.closed) {
    ventanaPrevia.location.href = url;
    return true;
  }
  const ventana = window.open(url, '_blank', 'noopener,noreferrer');
  return ventana !== null;
}
