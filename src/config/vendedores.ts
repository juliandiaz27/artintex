/** Vendedores y WhatsApp de atención por pedido */

export type VendedorConfig = {
  id: string;
  label: string;
  phone: string;
};

/** WhatsApp general si el cliente no elige vendedor (Ezequiel) */
export const WHATSAPP_GENERAL = '5491176596743';

export const VENDEDORES: VendedorConfig[] = [
  { id: 'sandro', label: 'Sandro', phone: '5491167912761' },
  { id: 'agustin', label: 'Agustín', phone: '5491167348599' },
  { id: 'paula', label: 'Paula', phone: '5491136047323' },
  { id: 'jonatan', label: 'Jonatan', phone: '5491154283522' },
  { id: 'mauricio', label: 'Mauricio', phone: '5491176444703' },
  { id: 'franchesco', label: 'Franchesco', phone: '5491163740158' },
  { id: 'ezequiel', label: 'Ezequiel', phone: '5491176596743' },
];

export const FORMAS_PAGO = ['Efectivo', 'Transferencia', 'Tarjeta de crédito'] as const;

export function telefonoWhatsAppVendedor(
  vendedorId: string,
  lista: readonly VendedorConfig[] = VENDEDORES
): string {
  const v = lista.find((x) => x.id === vendedorId);
  return v?.phone ?? WHATSAPP_GENERAL;
}

export function etiquetaVendedor(
  vendedorId: string,
  lista: readonly VendedorConfig[] = VENDEDORES
): string {
  if (!vendedorId) return '';
  return lista.find((x) => x.id === vendedorId)?.label ?? vendedorId;
}
