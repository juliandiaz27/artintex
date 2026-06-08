import { useCallback, useEffect, useState } from 'react';
import {
  VendedoresService,
  normalizarTelefonoWhatsApp,
  slugFromNombre,
} from '../../services/vendedoresService';
import type { Vendedor, VendedorInput } from '../../types/vendedor';

const inputClass =
  'w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-slate-500 focus:ring-1 focus:ring-slate-400/30';

type FormState = {
  nombre: string;
  slug: string;
  telefono_whatsapp: string;
  orden: string;
  activo: boolean;
};

const formVacio: FormState = {
  nombre: '',
  slug: '',
  telefono_whatsapp: '',
  orden: '0',
  activo: true,
};

export function VendedoresPage() {
  const [vendedores, setVendedores] = useState<Vendedor[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [editando, setEditando] = useState<Vendedor | null>(null);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [form, setForm] = useState<FormState>(formVacio);
  const [slugManual, setSlugManual] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setCargando(true);
      setError(null);
      const data = await VendedoresService.listarTodos();
      setVendedores(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar vendedores');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const abrirNuevo = () => {
    setEditando(null);
    setForm(formVacio);
    setSlugManual(false);
    setMostrarFormulario(true);
  };

  const abrirEditar = (v: Vendedor) => {
    setEditando(v);
    setForm({
      nombre: v.nombre,
      slug: v.slug,
      telefono_whatsapp: v.telefono_whatsapp,
      orden: String(v.orden),
      activo: v.activo,
    });
    setSlugManual(true);
    setMostrarFormulario(true);
  };

  const cerrarFormulario = () => {
    setMostrarFormulario(false);
    setEditando(null);
    setForm(formVacio);
    setSlugManual(false);
  };

  const handleNombreChange = (nombre: string) => {
    setForm((prev) => ({
      ...prev,
      nombre,
      slug: slugManual ? prev.slug : slugFromNombre(nombre),
    }));
  };

  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault();
    const nombre = form.nombre.trim();
    const slug = form.slug.trim().toLowerCase();
    const telefono = normalizarTelefonoWhatsApp(form.telefono_whatsapp);
    const orden = Number.parseInt(form.orden, 10) || 0;

    if (!nombre) {
      setError('El nombre es obligatorio.');
      return;
    }
    if (!slug) {
      setError('El identificador (slug) es obligatorio.');
      return;
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      setError('El identificador solo puede tener letras minúsculas, números y guiones.');
      return;
    }
    if (telefono.length < 10) {
      setError('El WhatsApp debe tener al menos 10 dígitos (código país + número).');
      return;
    }

    const payload: VendedorInput = {
      slug,
      nombre,
      telefono_whatsapp: telefono,
      orden,
      activo: form.activo,
    };

    try {
      setGuardando(true);
      setError(null);
      if (editando) {
        await VendedoresService.actualizar({ id: editando.id, ...payload });
      } else {
        await VendedoresService.crear(payload);
      }
      cerrarFormulario();
      await cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar');
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminar = async (v: Vendedor) => {
    if (
      !window.confirm(
        `¿Eliminar a ${v.nombre}? Los pedidos ya guardados conservan su nombre en el historial.`
      )
    ) {
      return;
    }
    try {
      setError(null);
      await VendedoresService.eliminar(v.id);
      await cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar');
    }
  };

  const toggleActivo = async (v: Vendedor) => {
    try {
      setError(null);
      await VendedoresService.actualizar({ id: v.id, activo: !v.activo });
      await cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar');
    }
  };

  return (
    <div className="p-6 md:p-8 max-w-4xl">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Vendedores</h1>
          <p className="text-sm text-slate-600 mt-1">
            Aparecen en el carrito de la tienda. El WhatsApp debe ir sin + ni espacios (ej.{' '}
            <span className="font-mono text-xs">5491176596743</span>).
          </p>
        </div>
        <button
          type="button"
          onClick={abrirNuevo}
          className="px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800"
        >
          + Nuevo vendedor
        </button>
      </div>

      {error && (
        <p className="mb-4 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      {cargando ? (
        <p className="text-slate-500">Cargando…</p>
      ) : vendedores.length === 0 ? (
        <p className="text-slate-500">
          No hay vendedores en la base. Si acabás de crear la tabla, ejecutá{' '}
          <code className="text-xs bg-slate-100 px-1 rounded">supabase/VENDEDORES.sql</code> en
          Supabase.
        </p>
      ) : (
        <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Nombre</th>
                <th className="px-4 py-3 hidden sm:table-cell">WhatsApp</th>
                <th className="px-4 py-3 w-16 text-center">Orden</th>
                <th className="px-4 py-3 w-24">Estado</th>
                <th className="px-4 py-3 w-40 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {vendedores.map((v) => (
                <tr key={v.id} className={!v.activo ? 'opacity-60' : undefined}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{v.nombre}</p>
                    <p className="text-xs text-slate-500 font-mono">{v.slug}</p>
                  </td>
                  <td className="px-4 py-3 hidden sm:table-cell font-mono text-xs text-slate-600">
                    {v.telefono_whatsapp}
                  </td>
                  <td className="px-4 py-3 text-center text-slate-600">{v.orden}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block text-xs px-2 py-0.5 rounded-full ${
                        v.activo
                          ? 'bg-green-100 text-green-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {v.activo ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => abrirEditar(v)}
                      className="text-xs text-slate-700 hover:underline"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleActivo(v)}
                      className="text-xs text-slate-700 hover:underline"
                    >
                      {v.activo ? 'Desactivar' : 'Activar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEliminar(v)}
                      className="text-xs text-red-600 hover:underline"
                    >
                      Eliminar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {mostrarFormulario && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
          role="dialog"
          aria-modal="true"
          aria-labelledby="vendedor-form-title"
        >
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
            <h2 id="vendedor-form-title" className="text-lg font-semibold text-slate-900 mb-4">
              {editando ? 'Editar vendedor' : 'Nuevo vendedor'}
            </h2>
            <form onSubmit={handleGuardar} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Nombre *</label>
                <input
                  type="text"
                  required
                  value={form.nombre}
                  onChange={(e) => handleNombreChange(e.target.value)}
                  className={inputClass}
                  placeholder="Ej. María"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Identificador (slug) *
                </label>
                <input
                  type="text"
                  required
                  value={form.slug}
                  onChange={(e) => {
                    setSlugManual(true);
                    setForm((prev) => ({ ...prev, slug: e.target.value.toLowerCase() }));
                  }}
                  className={`${inputClass} font-mono text-xs`}
                  placeholder="maria-gomez"
                  disabled={!!editando}
                />
                {editando && (
                  <p className="text-xs text-slate-500 mt-1">
                    El identificador no se puede cambiar al editar (evita romper pedidos en curso).
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  WhatsApp (solo dígitos) *
                </label>
                <input
                  type="text"
                  required
                  inputMode="numeric"
                  value={form.telefono_whatsapp}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, telefono_whatsapp: e.target.value }))
                  }
                  className={`${inputClass} font-mono`}
                  placeholder="5491112345678"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Orden</label>
                <input
                  type="number"
                  value={form.orden}
                  onChange={(e) => setForm((prev) => ({ ...prev, orden: e.target.value }))}
                  className={inputClass}
                />
                <p className="text-xs text-slate-500 mt-1">Menor número = más arriba en el carrito.</p>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={form.activo}
                  onChange={(e) => setForm((prev) => ({ ...prev, activo: e.target.checked }))}
                  className="rounded border-slate-300"
                />
                Visible en la tienda (activo)
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={cerrarFormulario}
                  className="px-4 py-2 text-sm text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
                  disabled={guardando}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="px-4 py-2 text-sm bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50"
                >
                  {guardando ? 'Guardando…' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
