import { FORMAS_PAGO, VENDEDORES, WHATSAPP_GENERAL } from './vendedores';

/** Configuración pública del sitio Artintex — https://artintex.com.ar */
export const SITE = {
  name: 'Artintex',
  razonSocial:
    (import.meta.env.VITE_BUSINESS_RAZON_SOCIAL as string | undefined)?.trim() || 'Artintex',
  cuit: (import.meta.env.VITE_BUSINESS_CUIT as string | undefined)?.trim() || '',
  logoUrl: '/logo-artintex.png',
  tagline: 'Distribuidor líder de cierres YKK® e insumos para calzado, textil y marroquinería.',
  instagram: '',
  instagramHandle: '',
  elfsightInstagramAppId: (import.meta.env.VITE_ELFSIGHT_INSTAGRAM_APP_ID as string | undefined)?.trim() || '',
  elfsightGoogleReviewsAppId:
    (import.meta.env.VITE_ELFSIGHT_GOOGLE_REVIEWS_APP_ID as string | undefined)?.trim() || '',
  email: 'info@artintex.com.ar',
  phone: '011 4672-2255',
  phoneWa: import.meta.env.VITE_WHATSAPP_NUMBER || WHATSAPP_GENERAL,
  address: 'Av. Gaona 4016, CABA',
  addressLines: ['Av. Gaona 4016', 'CABA'],
  hours: {
    weekdays: 'Lunes a Viernes: 8:30 a 17:00 hs',
    saturday: '',
    lines: ['Lunes a Viernes: 8:30 a 17:00 hs'],
  },
  mapsSearchUrl:
    'https://www.google.com/maps/search/?api=1&query=Artintex+Av.+Gaona+4016+CABA',
  vendedores: VENDEDORES,
  formasPago: FORMAS_PAGO,
  mapEmbedUrl: '',
} as const;
