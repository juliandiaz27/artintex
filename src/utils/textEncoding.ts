/**
 * Limpia textos con encoding roto (WordPress, Excel CSV Latin-1, NBSP).
 * Ej.: "AspiradoraÂ 35 litros" → "Aspiradora 35 litros"
 *      "WEMBLEYÂ®" → "WEMBLEY®"
 *      "METÃLICA" → "METÁLICA" (UTF-8 leído como Latin-1)
 */

/** UTF-8 mal interpretado como Latin-1/Windows-1252 (mojibake clásico) */
function repararMojibakeUtf8(texto: string): string {
  if (!/[\u0080-\u00ff]/.test(texto)) return texto;

  try {
    const bytes = Uint8Array.from(texto, (c) => c.charCodeAt(0) & 0xff);
    const reparado = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    if (reparado.includes('\uFFFD')) return texto;

    const sospechosos = (t: string) => (t.match(/[\u00c3\u00c2]|â€|Ã./g) ?? []).length;
    if (reparado !== texto && sospechosos(reparado) < sospechosos(texto)) {
      return reparado;
    }
  } catch {
    /* mantener original */
  }

  return texto;
}

export function limpiarTextoEncoding(texto: string | null | undefined): string {
  if (texto == null || texto === '') return '';

  let s = repararMojibakeUtf8(String(texto));

  s = s.replace(/\u00a0/g, ' ');
  s = s.replace(/[\u200b\u200c\u200d\ufeff]/g, '');

  // "Â" antes de espacio o número: NBSP UTF-8 guardado como Latin-1
  s = s.replace(/\u00c2(?=\s|[0-9])/gi, '');

  const reemplazos: [string, string][] = [
    ['Ã¡', 'á'],
    ['Ã©', 'é'],
    ['Ã­', 'í'],
    ['Ã³', 'ó'],
    ['Ãº', 'ú'],
    ['Ã±', 'ñ'],
    ['Ã‘', 'Ñ'],
    ['Ã¼', 'ü'],
    ['Ãœ', 'Ü'],
    ['\u00c3\u0081', 'Á'],
    ['\u00c3\u0089', 'É'],
    ['\u00c3\u008d', 'Í'],
    ['\u00c3\u0093', 'Ó'],
    ['\u00c3\u009a', 'Ú'],
    ['Â®', '®'],
    ['Â©', '©'],
    ['Â°', '°'],
    ['â€™', "'"],
    ['â€œ', '"'],
    ['â€', '"'],
    ['â€"', '—'],
  ];
  for (const [mal, bien] of reemplazos) {
    s = s.split(mal).join(bien);
  }

  return s.replace(/\s+/g, ' ').trim();
}

export function necesitaLimpieza(texto: string | null | undefined): boolean {
  if (!texto) return false;
  const s = String(texto);
  if (/\u00c2(?=\s|[0-9])/i.test(s)) return true;
  if (/\u00a0/.test(s)) return true;
  if (/Ã.|Â®|Â©|â€/.test(s)) return true;
  if (/[\u0080-\u00ff]/.test(s) && repararMojibakeUtf8(s) !== s) return true;
  return limpiarTextoEncoding(s) !== s.trim();
}
