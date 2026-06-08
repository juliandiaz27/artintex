/** Error PostgREST cuando faltan columnas (p. ej. home_nuevos sin migrar). */
export function isMissingColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const msg = (error.message || '').toLowerCase();
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    msg.includes('does not exist') ||
    msg.includes('column') && msg.includes('home_')
  );
}
