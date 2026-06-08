import { useRef, useEffect } from 'react';
import type { Remito } from '../../types/remito';
import { formatearFechaEsAR, parseFechaSoloLocal } from '../../utils/fechaLocal';

interface VistaImpresionProps {
  remito: Remito;
  onCerrar: () => void;
  /** Se llama antes de imprimir para registrar en BD quién/cuándo imprimió */
  onRegistrarImpresion?: (remitoId: string) => Promise<void>;
}

export function VistaImpresion({ remito, onCerrar, onRegistrarImpresion }: VistaImpresionProps) {
  const paperRef = useRef<HTMLDivElement>(null);

  const items = remito.items || [];

  const formatearMoneda = (valor: number) => {
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS'
    }).format(valor);
  };

  const formatearFecha = (fecha: string) => formatearFechaEsAR(fecha);

  const formatearFechaParaArchivo = (fecha: string) => {
    const date = parseFechaSoloLocal(fecha);
    const dia = String(date.getDate()).padStart(2, '0');
    const mes = String(date.getMonth() + 1).padStart(2, '0');
    const año = date.getFullYear();
    return `${dia}-${mes}-${año}`;
  };

  const generarNombreArchivo = () => {
    const numero = remito.numero_comprobante || 'SIN-NUMERO';
    const cliente = (remito.cliente_razon_social || remito.cliente_nombre || 'Sin-cliente')
      .replace(/[^a-zA-Z0-9]/g, '-')
      .substring(0, 30); // Limitar longitud
    const fecha = formatearFechaParaArchivo(remito.fecha_emision);
    return `${numero}-${cliente}-${fecha}`;
  };

  // Función para mover el paper al body antes de imprimir
  const prepararParaImprimir = () => {
    if (!paperRef.current) return;
    
    const paper = paperRef.current;
    const paperClone = paper.cloneNode(true) as HTMLElement;
    paperClone.id = 'print-paper-temp';
    paperClone.style.position = 'absolute';
    paperClone.style.left = '-9999px';
    paperClone.style.top = '0';
    document.body.appendChild(paperClone);
    
    // Ocultar todo excepto el paper clonado
    const style = document.createElement('style');
    style.id = 'print-style-temp';
    style.textContent = `
      @media print {
        body > *:not(#print-paper-temp) {
          display: none !important;
        }
        #print-paper-temp {
          display: block !important;
          position: static !important;
          left: auto !important;
          top: auto !important;
          width: 100% !important;
          max-width: 100% !important;
          margin: 0 !important;
          padding: 0.35cm 0.5cm !important;
        }
      }
    `;
    document.head.appendChild(style);
  };

  // Función para limpiar después de imprimir
  const limpiarDespuesDeImprimir = () => {
    const tempPaper = document.getElementById('print-paper-temp');
    if (tempPaper) {
      tempPaper.remove();
    }
    const tempStyle = document.getElementById('print-style-temp');
    if (tempStyle) {
      tempStyle.remove();
    }
  };

  const handleImprimir = async () => {
    if (onRegistrarImpresion && remito.id) {
      try {
        await onRegistrarImpresion(remito.id);
      } catch (e) {
        console.error('Error al registrar impresión:', e);
      }
    }
    const nombreArchivo = generarNombreArchivo();
    const tituloOriginal = document.title;
    document.title = `Remito ${nombreArchivo}`;
    prepararParaImprimir();
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        limpiarDespuesDeImprimir();
        document.title = tituloOriginal;
      }, 500);
    }, 100);
  };

  const handleGuardarPDF = async () => {
    if (onRegistrarImpresion && remito.id) {
      try {
        await onRegistrarImpresion(remito.id);
      } catch (e) {
        console.error('Error al registrar impresión:', e);
      }
    }
    const nombreArchivo = generarNombreArchivo();
    const tituloOriginal = document.title;
    document.title = `Remito ${nombreArchivo}`;
    prepararParaImprimir();
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        limpiarDespuesDeImprimir();
        document.title = tituloOriginal;
      }, 500);
    }, 100);
  };

  // Limpiar al desmontar el componente
  useEffect(() => {
    return () => {
      limpiarDespuesDeImprimir();
    };
  }, []);

  return (
    <div className="fixed  inset-0 bg-white z-50 overflow-auto print:overflow-visible print:relative print:inset-auto">
      {/* Toolbar de acciones - Solo visible en pantalla */}
      <div className="toolbar bg-slate-100 border-b p-4 flex items-center justify-between print:hidden">
        <div className="flex items-center gap-4">
          <button
            onClick={onCerrar}
            className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            ← Volver
          </button>
          <h2 className="text-lg font-semibold text-slate-900">
            Vista de Impresión - Remito {remito.numero_comprobante}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleImprimir}
            className="inline-flex items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            🖨️ Imprimir
          </button>
          <button
            onClick={handleGuardarPDF}
            className="inline-flex items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            📄 Guardar PDF
          </button>
        </div>
      </div>

      {/* Papel del remito - Formato A4 */}
      <div ref={paperRef} className="paper bg-white max-w-[70rem] mx-auto p-8 min-h-screen">

        {/* Encabezado: logo+nombre (compacto) | R centrada | resto de la info. En impresión doc-head lo compacta para que entren productos en la 1ª hoja. */}
        <header className="doc-head flex items-start w-full mb-5 pb-4 border-b border-slate-300 gap-x-4">
          <div className="flex flex-col items-start shrink-0 min-w-0">
            <img
              src="/logo-2.png"
              alt="Artintex"
              className="h-16 w-auto max-w-[72px] object-contain object-top mb-0.5 print:h-[3.5rem] print:mb-0"
            />
            <h1 className="text-[1.05rem] font-bold text-slate-900 tracking-tight mb-0.5 leading-tight">
              ARTINTEX
            </h1>
            <p className="text-sm text-slate-600">Teléfono: 011 4672-2255 · Av. Gaona 4016, CABA</p>
          </div>
          <div className="flex-1 flex justify-center min-w-0">
            <div className="doc-letter w-20 h-20 border-2 border-slate-900 text-slate-900 text-[2.25rem] font-normal flex items-center justify-center shrink-0">
              R
            </div>
          </div>
          <div className="flex-1 flex items-start justify-end gap-x-10 min-w-0">
            <div className="flex flex-col gap-y-1 text-sm text-left">
              <div className="flex gap-3 text-slate-700 font-medium tracking-wider">
                <span>A</span><span>B</span><span>C</span><span>D</span><span>E</span><span>P</span>
              </div>
              <div>
                <div className="text-slate-600">Armado por:</div>
                <div className="font-medium text-slate-900 min-h-[1.25rem]">{remito.armado_por ?? ''}</div>
              </div>
              <div>
                <div className="text-slate-600 whitespace-nowrap">Cantidad de bultos:</div>
                <div className="font-medium text-slate-900 min-h-[1.25rem]">{remito.cantidad_bultos ?? ''}</div>
              </div>
            </div>
            <div className="flex flex-col gap-y-1.5 text-right text-sm shrink-0">
              <div>
                <div className="text-slate-600">Fecha de Emisión</div>
                <div className="font-bold">{formatearFecha(remito.fecha_emision)}</div>
              </div>
              <div>
                <div className="text-slate-600">Comp. Nro.</div>
                <div className="font-bold">{remito.numero_comprobante || '0000'}</div>
              </div>
            </div>
          </div>
        </header>

        {/* Datos del cliente: 3 columnas. En impresión doc-client compacto para que entren productos en la 1ª hoja. */}
        <section className="doc-client mb-6 text-sm grid grid-cols-3 items-baseline gap-x-8 gap-y-2">
          <div className="text-left">
            <span className="text-slate-600 font-medium">Cliente: </span>
            <span>{remito.cliente_razon_social || remito.cliente_nombre}</span>
          </div>
          <div className="text-center">
            <span className="text-slate-600 font-medium">Recibe: </span>
            <span>{remito.cliente_nombre || '-'}</span>
          </div>
          <div className="text-right">
            <span className="text-slate-600 font-medium">N° Cliente: </span>
            <span>{remito.cliente_numero_cliente || '-'}</span>
          </div>
          <div className="text-left">
            <span className="text-slate-600 font-medium">Direc.: </span>
            <span>{remito.cliente_direccion || '-'}</span>
          </div>
          <div className="text-center">
            <span className="text-slate-600 font-medium">Barrio: </span>
            <span>{remito.cliente_localidad || remito.cliente_colegio || '-'}</span>
          </div>
          <div className="text-right">
            <span className="text-slate-600 font-medium">Teléfono: </span>
            <span>{remito.cliente_telefono || '-'}</span>
          </div>
        </section>

        {/* Tabla única: el navegador corta automáticamente por hoja según el espacio (sin fijo de ítems). */}
        <section className="doc-items w-full">
          <table className="w-full border-collapse remito-table">
            <thead>
              <tr className="border-b-2 border-slate-400">
                <th className="px-3 py-2 text-left text-sm font-bold text-slate-900 w-20">Código</th>
                <th className="px-3 py-2 text-left text-sm font-bold text-slate-900">Detalle</th>
                <th className="px-3 py-2 text-center text-sm font-bold text-slate-900 w-16">Cant.</th>
                <th className="px-3 py-2 text-right text-sm font-bold text-slate-900 w-20">Precio</th>
                <th className="px-3 py-2 text-right text-sm font-bold text-slate-900 w-24">Total</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => (
                <tr key={index} className="border-b border-slate-200 remito-row">
                  <td className="px-3 py-2 text-sm text-slate-700">{item.codigo || '—'}</td>
                  <td className="px-3 py-2 text-sm text-slate-900 font-medium">{item.detalle}</td>
                  <td className="px-3 py-2 text-center text-sm text-slate-700">{item.cantidad}</td>
                  <td className="px-3 py-2 text-right text-sm text-slate-700">{item.precio.toLocaleString('es-AR')}</td>
                  <td className="px-3 py-2 text-right text-sm font-bold text-slate-900">{formatearMoneda(item.total)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="remito-tfoot-row">
                <td colSpan={5} className="px-3 py-2 text-right text-sm font-bold text-slate-900 border-t-2 border-slate-400">
                  <span className="inline-flex justify-end gap-8 w-full max-w-xs">
                    <span>Total</span>
                    <span>{formatearMoneda(remito.total)}</span>
                  </span>
                </td>
              </tr>
            </tfoot>
          </table>
          <div className="remito-total print:hidden">
            <div className="flex justify-end">
              <div className="w-64 flex justify-between py-2 text-sm font-medium text-slate-900">
                <span>Total</span>
                <span>{formatearMoneda(remito.total)}</span>
              </div>
            </div>
          </div>
          <section className="foot mt-6 break-inside-avoid">
            <div className="border-t-2 border-slate-300 pt-4">
              <div className="text-sm font-bold text-slate-900 mb-2">Observaciones</div>
              <div className="text-sm text-slate-700 min-h-10 border-b border-dotted border-slate-300 pb-1">
                {remito.observaciones || 'Notas, devoluciones, condiciones especiales, etc.'}
              </div>
            </div>
          </section>
        </section>

        {/* Pie fijo en impresión: Total en TODAS las hojas (position:fixed se repite por página) */}
        <div className="remito-print-footer-fixed hidden print:block text-sm text-slate-900" aria-hidden="true">
          <div className="flex justify-end">
            <span>Total <span className="ml-4">{formatearMoneda(remito.total)}</span></span>
          </div>
        </div>
      </div>
    </div>
  );
}
