import { useMemo, useState } from 'react';
import { FORMAS_PAGO } from '../../config/vendedores';
import { PedidosService } from '../../services/pedidosService';
import type { PedidoItemInput } from '../../types/pedido';
import { formatPrecio } from '../../utils/format';
import { armarMensajePedido } from '../../utils/whatsappPedido';

type LineaForm = {
  detalle: string;
  cantidad: string;
  precio: string;
};

const lineaVacia = (): LineaForm => ({ detalle: '', cantidad: '1', precio: '' });

interface Props {
  onCreado: () => void;
  onCancelar: () => void;
}

export function FormularioPedidoManual({ onCreado, onCancelar }: Props) {
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [formaPago, setFormaPago] = useState<string>(FORMAS_PAGO[0]);
  const [direccion, setDireccion] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [lineas, setLineas] = useState<LineaForm[]>([lineaVacia(), lineaVacia()]);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const itemsValidos = useMemo(() => {
    return lineas
      .map((l) => {
        const cantidad = parseInt(l.cantidad, 10);
        const precio = parseFloat(l.precio.replace(',', '.'));
        if (!l.detalle.trim() || !Number.isFinite(cantidad) || cantidad < 1 || !Number.isFinite(precio) || precio < 0) {
          return null;
        }
        const subtotal = cantidad * precio;
        return { detalle: l.detalle.trim(), cantidad, precio_unitario: precio, subtotal };
      })
      .filter(Boolean) as Array<{ detalle: string; cantidad: number; precio_unitario: number; subtotal: number }>;
  }, [lineas]);

  const total = itemsValidos.reduce((s, it) => s + it.subtotal, 0);

  const actualizarLinea = (index: number, campo: keyof LineaForm, valor: string) => {
    setLineas((prev) => prev.map((l, i) => (i === index ? { ...l, [campo]: valor } : l)));
  };

  const agregarLinea = () => setLineas((prev) => [...prev, lineaVacia()]);

  const quitarLinea = (index: number) => {
    if (lineas.length <= 1) return;
    setLineas((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!nombre.trim()) {
      setError('Ingresá el nombre del cliente.');
      return;
    }
    if (itemsValidos.length === 0) {
      setError('Agregá al menos un producto con cantidad y precio válidos.');
      return;
    }

    const items: PedidoItemInput[] = itemsValidos.map((it, i) => ({
      cantidad: it.cantidad,
      detalle: it.detalle,
      precio_unitario: it.precio_unitario,
      subtotal: it.subtotal,
      orden: i,
    }));

    const mensaje = armarMensajePedido({
      lineas: itemsValidos.map((it) => ({
        cantidad: it.cantidad,
        detalle: it.detalle,
        precioUnitario: it.precio_unitario,
      })),
      total,
      nombre: nombre.trim(),
      formaPago,
      direccion: direccion.trim() || undefined,
      observaciones: observaciones.trim() || undefined,
      telefono: telefono.trim() || undefined,
    });

    setGuardando(true);
    try {
      await PedidosService.crear(
        {
          nombre: nombre.trim(),
          forma_pago: formaPago,
          direccion: direccion.trim() || undefined,
          observaciones: observaciones.trim() || undefined,
          telefono_cliente: telefono.trim() || undefined,
          total,
          mensaje_whatsapp: mensaje,
        },
        items
      );
      onCreado();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el pedido');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-slate-200 bg-white shadow-sm p-5 sm:p-6 space-y-5"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Cargar pedido manual</h2>
          <p className="text-sm text-slate-600 mt-1">
            Para pedidos tomados por teléfono, WhatsApp o mostrador.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancelar}
          className="text-sm text-slate-500 hover:text-slate-800"
        >
          Cerrar
        </button>
      </div>

      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{error}</p>
      )}

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Nombre *</label>
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            required
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Teléfono</label>
          <input
            value={telefono}
            onChange={(e) => setTelefono(e.target.value)}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            placeholder="11 1234-5678"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Forma de pago</label>
          <select
            value={formaPago}
            onChange={(e) => setFormaPago(e.target.value)}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
          >
            {FORMAS_PAGO.map((fp) => (
              <option key={fp} value={fp}>
                {fp}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Dirección</label>
          <input
            value={direccion}
            onChange={(e) => setDireccion(e.target.value)}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-slate-600 mb-1">Observaciones</label>
          <textarea
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            rows={2}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Productos</p>
          <button
            type="button"
            onClick={agregarLinea}
            className="text-xs font-medium text-at-primary hover:underline"
          >
            + Agregar línea
          </button>
        </div>
        <div className="space-y-2">
          {lineas.map((linea, index) => (
            <div key={index} className="grid grid-cols-12 gap-2 items-end">
              <div className="col-span-6 sm:col-span-5">
                <input
                  value={linea.detalle}
                  onChange={(e) => actualizarLinea(index, 'detalle', e.target.value)}
                  placeholder="Detalle del producto"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div className="col-span-2">
                <input
                  type="number"
                  min={1}
                  value={linea.cantidad}
                  onChange={(e) => actualizarLinea(index, 'cantidad', e.target.value)}
                  placeholder="Cant."
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div className="col-span-3 sm:col-span-2">
                <input
                  value={linea.precio}
                  onChange={(e) => actualizarLinea(index, 'precio', e.target.value)}
                  placeholder="Precio"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div className="col-span-1">
                <button
                  type="button"
                  onClick={() => quitarLinea(index)}
                  disabled={lineas.length <= 1}
                  className="w-full py-2 text-slate-400 hover:text-red-600 disabled:opacity-30"
                  title="Quitar línea"
                >
                  ✕
                </button>
              </div>
            </div>
          ))}
        </div>
        <p className="text-right text-sm font-semibold text-slate-800 mt-3">
          Total: <span className="text-at-accent">{formatPrecio(total)}</span>
        </p>
      </div>

      <div className="flex flex-wrap gap-3 pt-2">
        <button
          type="submit"
          disabled={guardando || itemsValidos.length === 0}
          className="rounded-lg bg-at-primary px-4 py-2 text-sm font-medium text-white hover:bg-at-primary-hover disabled:opacity-50"
        >
          {guardando ? 'Guardando…' : 'Guardar pedido'}
        </button>
        <button
          type="button"
          onClick={onCancelar}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}
