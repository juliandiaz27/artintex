/**
 * Utilidades para importar y exportar datos en formato CSV
 */

/**
 * Exportar datos a CSV
 */
export function exportarACSV<T extends Record<string, any>>(
  datos: T[],
  nombreArchivo: string,
  columnas: { key: keyof T; header: string }[]
): void {
  if (datos.length === 0) {
    throw new Error('No hay datos para exportar');
  }

  // Crear encabezados
  const headers = columnas.map(col => col.header).join(',');
  
  // Crear filas de datos
  const filas = datos.map(item => {
    return columnas.map(col => {
      const valor = item[col.key];
      // Escapar comillas y envolver en comillas si contiene comas o comillas
      if (valor === null || valor === undefined) {
        return '';
      }
      const valorStr = String(valor);
      if (valorStr.includes(',') || valorStr.includes('"') || valorStr.includes('\n')) {
        return `"${valorStr.replace(/"/g, '""')}"`;
      }
      return valorStr;
    }).join(',');
  });

  // Combinar todo
  const csv = [headers, ...filas].join('\n');

  // Crear blob y descargar
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' }); // BOM para Excel
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${nombreArchivo}_${new Date().toISOString().split('T')[0]}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Parsear CSV a array de objetos
 */
export function parsearCSV<T extends Record<string, any>>(
  textoCSV: string,
  mapeoColumnas: { csvHeader: string; key: keyof T; required?: boolean }[]
): T[] {
  const lineas = textoCSV.split(/\r?\n/).filter(linea => linea.trim());
  
  if (lineas.length < 2) {
    throw new Error('El archivo CSV debe tener al menos una fila de encabezados y una fila de datos');
  }

  const delimiter = detectarDelimitador(lineas[0]);

  // Parsear encabezados
  const headers = parsearLineaCSV(lineas[0], delimiter);
  
  // Crear mapa de índices de columnas
  const indiceColumnas: Record<string, number> = {};
  headers.forEach((header, index) => {
    indiceColumnas[normalizarHeader(header)] = index;
  });

  // Validar que existan todas las columnas requeridas
  const columnasFaltantes = mapeoColumnas
    .filter(col => col.required && indiceColumnas[normalizarHeader(col.csvHeader)] === undefined)
    .map(col => col.csvHeader);
  
  if (columnasFaltantes.length > 0) {
    throw new Error(`Faltan columnas requeridas: ${columnasFaltantes.join(', ')}`);
  }

  // Parsear datos
  const datos: T[] = [];
  const errores: string[] = [];

  for (let i = 1; i < lineas.length; i++) {
    try {
      const valores = parsearLineaCSV(lineas[i], delimiter);
      const objeto: any = {};

      mapeoColumnas.forEach(col => {
        const indice = indiceColumnas[normalizarHeader(col.csvHeader)];
        if (indice !== undefined && valores[indice] !== undefined) {
          let valor = valores[indice].trim();
          
          // Convertir valores numéricos
          if (typeof col.key === 'string' && (col.key.includes('precio') || col.key.includes('cantidad'))) {
            valor = parseFloat(valor) || 0;
          }
          
          objeto[col.key] = valor || null;
        } else if (col.required) {
          throw new Error(`Fila ${i + 1}: Falta el valor requerido para "${col.csvHeader}"`);
        }
      });

      datos.push(objeto as T);
    } catch (error) {
      errores.push(`Fila ${i + 1}: ${error instanceof Error ? error.message : 'Error desconocido'}`);
    }
  }

  if (errores.length > 0 && datos.length === 0) {
    throw new Error(`Errores al parsear CSV:\n${errores.join('\n')}`);
  }

  if (errores.length > 0) {
    console.warn('Algunas filas tuvieron errores:', errores);
  }

  return datos;
}

/**
 * Parsear una línea de CSV respetando comillas
 */
function parsearLineaCSV(linea: string, delimiter: string = ','): string[] {
  const valores: string[] = [];
  let valorActual = '';
  let dentroDeComillas = false;

  for (let i = 0; i < linea.length; i++) {
    const char = linea[i];
    const siguienteChar = linea[i + 1];

    if (char === '"') {
      if (dentroDeComillas && siguienteChar === '"') {
        // Comilla escapada
        valorActual += '"';
        i++; // Saltar la siguiente comilla
      } else {
        // Toggle de comillas
        dentroDeComillas = !dentroDeComillas;
      }
    } else if (char === delimiter && !dentroDeComillas) {
      // Fin del valor
      valores.push(valorActual);
      valorActual = '';
    } else {
      valorActual += char;
    }
  }

  // Agregar el último valor
  valores.push(valorActual);

  return valores;
}

export function normalizarHeader(header: string): string {
  // Quita BOM UTF-8 si existe, recorta espacios, elimina comillas envolventes y compara case-insensitive
  return header
    .replace(/^\uFEFF/, '')
    .trim()
    .replace(/^"(.*)"$/, '$1')
    .trim()
    .toLowerCase();
}

export function detectarDelimitador(lineaEncabezado: string): ',' | ';' {
  // Heurística simple: el que más aparece en la primer línea
  const commas = (lineaEncabezado.match(/,/g) || []).length;
  const semis = (lineaEncabezado.match(/;/g) || []).length;
  return semis > commas ? ';' : ',';
}

/** Primera fila del CSV: textos originales y normalizados (para mapeo flexible). */
export function leerEncabezadosCsv(contenido: string): {
  headers: string[];
  normalized: string[];
  delimiter: ',' | ';';
} {
  const lineas = contenido.split(/\r?\n/).filter((linea) => linea.trim());
  if (lineas.length === 0) {
    throw new Error('El archivo CSV está vacío');
  }
  const delimiter = detectarDelimitador(lineas[0]);
  const headers = parsearLineaCSV(lineas[0].replace(/^\uFEFF/, ''), delimiter);
  const normalized = headers.map((h) => normalizarHeader(h));
  return { headers, normalized, delimiter };
}

/**
 * Leer archivo CSV
 */
export function leerArchivoCSV(archivo: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = (e) => {
      const contenido = e.target?.result as string;
      resolve(contenido);
    };
    
    reader.onerror = () => {
      reject(new Error('Error al leer el archivo'));
    };
    
    reader.readAsText(archivo, 'UTF-8');
  });
}


