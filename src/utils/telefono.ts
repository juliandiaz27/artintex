/** Teléfono solo dígitos (Argentina: 54 + área + número) */
export function normalizarTelefono(raw: string | null | undefined): string {
  if (!raw) return '';
  let d = String(raw).replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0') && d.length > 10) d = d.replace(/^0+/, '');
  return d;
}

export function telefonoValido(raw: string): boolean {
  const d = normalizarTelefono(raw);
  return d.length >= 10 && d.length <= 15;
}

export function formatearTelefonoDisplay(raw: string): string {
  const d = normalizarTelefono(raw);
  if (!d) return '';
  if (d.length >= 10 && d.startsWith('54')) {
    return `+${d.slice(0, 2)} ${d.slice(2, 4)} ${d.slice(4)}`.trim();
  }
  return d;
}
