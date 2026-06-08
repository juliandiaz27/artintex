/** Validación del formulario de checkout en /carrito */

export type ErroresPedidoCarrito = Partial<
  Record<'nombre' | 'telefono' | 'direccion' | 'formaPago', string>
>;

export function soloDigitosTelefono(value: string): string {
  return value.replace(/\D/g, '');
}

/** Teléfono argentino: 10 dígitos locales o 12–13 con código 54 */
export function esTelefonoArgentinoValido(value: string): boolean {
  const digits = soloDigitosTelefono(value);
  if (digits.length < 10 || digits.length > 13) return false;
  if (digits.startsWith('54')) return digits.length >= 12;
  return digits.length >= 10;
}

export function validarPedidoCarrito(data: {
  nombre: string;
  telefono: string;
  direccion: string;
  formaPago: string;
}): ErroresPedidoCarrito {
  const errores: ErroresPedidoCarrito = {};
  const nombre = data.nombre.trim();
  const letrasNombre = nombre.replace(/[^\p{L}]/gu, '');

  if (letrasNombre.length < 4) {
    errores.nombre = 'El nombre debe tener al menos 4 letras';
  }

  const tel = data.telefono.trim();
  if (!tel) {
    errores.telefono = 'El teléfono es obligatorio';
  } else if (!esTelefonoArgentinoValido(tel)) {
    errores.telefono = 'Ingresá un teléfono válido (ej. 11 2345-6789 o +54 9 11 2345-6789)';
  }

  if (!data.direccion.trim()) {
    errores.direccion = 'La dirección es obligatoria';
  }

  if (!data.formaPago) {
    errores.formaPago = 'Seleccioná una forma de pago';
  }

  return errores;
}

export function tieneErroresPedido(errores: ErroresPedidoCarrito): boolean {
  return Object.keys(errores).length > 0;
}
