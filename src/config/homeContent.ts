import { SITE } from './site';

/** Contenido estático del home (textos de la web anterior). */

/** Cantidad máxima de productos por bloque en la página de inicio */
export const HOME_DESTACADOS = {
  nuevosMax: 8,
  masVendidosMax: 4,
} as const;

export const HOME_HERO = {
  ctaCatalog: 'Ver catálogo',
  ctaContact: 'Contacto',
  image: '/WhatsApp-Image-2026-04-08-at-5.58.37-PM-1.jpeg',
} as const;

export const HOME_SOMOS = {
  image: '/WhatsApp-Image-2026-02-06-at-11.57.51-1.jpeg',
  imageAlt: 'Artintex',
  title: 'Distribuidores líderes de cierres',
  description:
    'Desde 1967 acompañamos a la industria argentina. Cierres YKK® e insumos para calzado, textil y marroquinería. Armá tu pedido y cotizalo por WhatsApp.',
  ctaLabel: 'Compra ahora',
  ctaTo: '/tienda',
} as const;

export const GOOGLE_REVIEWS_URL = SITE.mapsSearchUrl;

