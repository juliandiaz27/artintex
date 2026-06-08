/**
 * Fechas solo-día (YYYY-MM-DD) y "hoy" en calendario local.
 * Evita el desfase de un día que produce parsear ISO date-only como UTC
 * y usar toISOString().split('T')[0] en zonas como America/Argentina/*.
 */

export function fechaLocalHoy(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Interpreta YYYY-MM-DD como fecha de calendario local (no medianoche UTC). */
export function parseFechaSoloLocal(fecha: string): Date {
  const [y, m, d] = fecha.split('T')[0].split('-').map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    return new Date(NaN);
  }
  return new Date(y, m - 1, d);
}

export function formatearFechaEsAR(fecha: string): string {
  return parseFechaSoloLocal(fecha).toLocaleDateString('es-AR');
}

/** 1 de marzo del año en curso (inicio de período habitual para CC). */
export function fechaPrimeroMarzoAnioActual(): string {
  const d = new Date();
  return `${d.getFullYear()}-03-01`;
}

/** Suma días en calendario local y devuelve YYYY-MM-DD. */
export function masDiasFechaLocal(fechaYYYYMMDD: string, dias: number): string {
  const d = parseFechaSoloLocal(fechaYYYYMMDD);
  d.setDate(d.getDate() + dias);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
