import { SITE } from './site';

/** Última actualización de textos legales (revisar con asesor local). */
export const LEGAL_LAST_UPDATED = '19 de mayo de 2026';

export const AVISO_PRECIOS_STOCK =
  'Los precios y la disponibilidad publicados son orientativos y pueden modificarse sin previo aviso. La confirmación del pedido, stock y valores finales se realiza por WhatsApp con nuestro equipo de ventas.';

export const AVISO_PEDIDO_WHATSAPP =
  'Al confirmar, tu pedido se guarda en nuestro sistema y se abre WhatsApp para coordinar pago y entrega. El pedido queda sujeto a confirmación por parte de Artintex.';

export type LegalSection = { title: string; paragraphs: string[] };

function datosTitular(): string[] {
  const lineas = [
    `${SITE.razonSocial}, con domicilio en ${SITE.address}.`,
    `Correo de contacto: ${SITE.email}. Teléfono / WhatsApp: ${SITE.phone}.`,
  ];
  if (SITE.cuit) lineas.push(`CUIT: ${SITE.cuit}.`);
  return lineas;
}

export const PRIVACIDAD_SECTIONS: LegalSection[] = [
  {
    title: '1. Responsable',
    paragraphs: datosTitular(),
  },
  {
    title: '2. Datos que recopilamos',
    paragraphs: [
      'A través del sitio web podemos recibir: nombre, teléfono, dirección de entrega, forma de pago elegida, productos solicitados, observaciones del pedido y, si nos escribís, email y mensaje de contacto.',
      'También guardamos datos técnicos básicos de navegación (por ejemplo cookies necesarias para el funcionamiento del carrito en tu dispositivo).',
    ],
  },
  {
    title: '3. Finalidad',
    paragraphs: [
      'Usamos tus datos para: procesar y gestionar pedidos, contactarte por WhatsApp o teléfono, responder consultas, mejorar nuestro catálogo y cumplir obligaciones legales cuando correspondan.',
      'No vendemos ni alquilamos tus datos personales a terceros con fines comerciales.',
    ],
  },
  {
    title: '4. Conservación y almacenamiento',
    paragraphs: [
      'Los pedidos y datos asociados se almacenan en servicios en la nube (base de datos segura). Conservamos la información el tiempo necesario para la gestión comercial y requisitos legales.',
    ],
  },
  {
    title: '5. Tus derechos',
    paragraphs: [
      'Podés solicitar acceso, rectificación o supresión de tus datos escribiendo a ' +
        SITE.email +
        '. Responderemos en un plazo razonable.',
    ],
  },
  {
    title: '6. Seguridad',
    paragraphs: [
      'Aplicamos medidas técnicas y organizativas razonables (acceso restringido al panel, conexión cifrada HTTPS, contraseñas para el personal autorizado). Ningún sistema es 100 % infalible; te pedimos también cuidar tu dispositivo.',
    ],
  },
  {
    title: '7. Menores',
    paragraphs: ['El sitio está dirigido a mayores de 18 años o con autorización de un adulto responsable.'],
  },
  {
    title: '8. Cambios',
    paragraphs: [
      'Podemos actualizar esta política. La fecha de última actualización figura al inicio de esta página.',
    ],
  },
];

export const TERMINOS_SECTIONS: LegalSection[] = [
  {
    title: '1. Aceptación',
    paragraphs: [
      `Al usar el sitio ${SITE.name} y confirmar un pedido, aceptás estos términos. Si no estás de acuerdo, no utilices el sitio para comprar.`,
    ],
  },
  {
    title: '2. Naturaleza del servicio',
    paragraphs: [
      'El sitio muestra un catálogo informativo. La compraventa se perfecciona cuando nuestro equipo confirma disponibilidad, precio final y condiciones por WhatsApp, teléfono o en el local.',
      'Un pedido enviado desde el carrito es una solicitud de cotización/compra, no una factura ni compromiso firme hasta nuestra confirmación.',
    ],
  },
  {
    title: '3. Precios y stock',
    paragraphs: [AVISO_PRECIOS_STOCK],
  },
  {
    title: '4. Formas de pago y entrega',
    paragraphs: [
      'Las formas de pago disponibles se informan en el carrito y se confirman al coordinar el pedido.',
      'Los plazos y costos de envío dependen de la zona y del volumen; se acuerdan al confirmar la venta.',
    ],
  },
  {
    title: '5. Cambios y devoluciones',
    paragraphs: [
      'Las políticas de cambio y devolución se rigen por la normativa vigente en la República Argentina y por lo acordado en cada operación. Consultanos antes de comprar si tenés dudas sobre un producto específico.',
    ],
  },
  {
    title: '6. Propiedad intelectual',
    paragraphs: [
      'El contenido del sitio (textos, imágenes, marca) pertenece a Artintex o sus proveedores y no puede copiarse sin autorización.',
    ],
  },
  {
    title: '7. Limitación de responsabilidad',
    paragraphs: [
      'No nos hacemos responsables por interrupciones del sitio, errores de tipeo en fichas de producto o demoras ajenas a nuestra gestión una vez confirmado el pedido, dentro de los límites que permita la ley.',
    ],
  },
  {
    title: '8. Ley aplicable',
    paragraphs: [
      'Estos términos se interpretan según las leyes de la República Argentina. Ante controversias, las partes buscarán una solución amistosa; en su defecto, serán competentes los tribunales ordinarios con jurisdicción correspondiente al domicilio del vendedor.',
    ],
  },
];

export const COMO_COMPRAR_STEPS = [
  {
    step: '1',
    title: 'Elegí productos',
    text: 'Navegá la tienda, usá el buscador o los filtros y agregá al carrito lo que necesites.',
  },
  {
    step: '2',
    title: 'Completá el pedido',
    text: 'En el carrito ingresá tus datos, dirección y forma de pago. Podés elegir un vendedor de referencia (opcional).',
  },
  {
    step: '3',
    title: 'Confirmá por WhatsApp',
    text: 'Al confirmar, guardamos tu pedido y abrimos WhatsApp para que coordines pago, envío y confirmación final con nuestro equipo.',
  },
  {
    step: '4',
    title: 'Seguimiento',
    text: 'En "Mis pedidos" (ícono de usuario en el menú) podés consultar pedidos anteriores con el mismo teléfono, sin crear cuenta.',
  },
];
