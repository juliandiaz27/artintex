import DOMPurify from 'dompurify';

const HTML_TAG = /<[a-z][\s\S]*>/i;

/** Corrige textos guardados con "\\n" literal en lugar de saltos de línea */
export function normalizarSaltosTexto(texto: string): string {
  if (!texto.includes('\\n')) return texto;
  return texto.replace(/\\n/g, '\n');
}

export function esDescripcionHtml(texto: string): boolean {
  return HTML_TAG.test(texto.trim());
}

/** Convierte texto plano o "\\n" a HTML para el editor WYSIWYG */
export function descripcionParaEditor(raw: string | undefined): string {
  if (!raw?.trim()) return '';
  const texto = normalizarSaltosTexto(raw.trim());
  if (esDescripcionHtml(texto)) return texto;
  const parrafos = texto.split(/\n{2,}/).filter((p) => p.trim());
  if (parrafos.length === 0) return '';
  return parrafos
    .map((p) => `<p>${p.trim().replace(/\n/g, '<br>')}</p>`)
    .join('');
}

/** HTML seguro para mostrar en la tienda */
export function sanitizarDescripcionHtml(html: string): string {
  const limpio = normalizarSaltosTexto(html);
  const comoHtml = esDescripcionHtml(limpio)
    ? limpio
    : descripcionParaEditor(limpio);
  return DOMPurify.sanitize(comoHtml, {
    ALLOWED_TAGS: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'ul', 'ol', 'li', 'h2', 'h3', 'a'],
    ALLOWED_ATTR: ['href', 'target', 'rel', 'class'],
  });
}

/** Vacío o solo etiquetas vacías */
export function descripcionVacia(html: string | undefined): boolean {
  if (!html?.trim()) return true;
  const sinTags = html.replace(/<[^>]+>/g, '').replace(/&nbsp;/gi, ' ').trim();
  return !sinTags;
}
