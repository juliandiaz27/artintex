import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { EditorProducto } from '../../components/productos/EditorProducto';
import { CatalogoService } from '../../services/catalogoService';
import { ProductosService } from '../../services/productosService';
import { supabase } from '../../supabaseClient';
import type { Producto, ProductoFormData } from '../../types/producto';
import { useToast } from '../../hooks/useToast';
import { ToastContainer } from '../../components/ui/ToastContainer';
import { adminPaths, adminProductoEditar } from '../../config/adminPaths';
import { leerProductoParaEditor, limpiarProductoParaEditor } from '../../utils/productoEditorNav';

export function ProductoEditorPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  /** Ruta dedicada /productos/nuevo no define :id; solo editar/:id trae el uuid */
  const esNuevo = !id || id === 'nuevo';
  const [guardando, setGuardando] = useState(false);
  const [cargaFallida, setCargaFallida] = useState(false);
  const [categorias, setCategorias] = useState<string[]>([]);
  const [marcas, setMarcas] = useState<string[]>([]);
  const { toasts, hideToast, showSuccess, showError } = useToast();

  const productoFallback = useMemo((): Producto | null => {
    if (esNuevo || !id) return null;
    const desdeState = (location.state as { producto?: Producto } | null)?.producto;
    if (desdeState?.id === id && desdeState.detalle?.trim()) return desdeState;
    const desdeStorage = leerProductoParaEditor(id);
    if (desdeStorage?.id === id && desdeStorage.detalle?.trim()) return desdeStorage;
    return null;
  }, [esNuevo, id, location.state]);

  const [producto, setProducto] = useState<Producto | null>(productoFallback);
  const [cargando, setCargando] = useState(!esNuevo && !productoFallback);

  const productoInvalido = (p: Producto | null): boolean =>
    !p || !p.id || !p.detalle || !p.detalle.trim();

  useEffect(() => {
    CatalogoService.categoriasConConteo()
      .then((cats) => setCategorias(cats.map((c) => c.nombre)))
      .catch(console.error);

    supabase
      .from('productos')
      .select('marca')
      .not('marca', 'is', null)
      .limit(500)
      .then(({ data }) => {
        const set = new Set<string>();
        (data || []).forEach((r) => {
          const m = (r.marca as string)?.trim();
          if (m) set.add(m);
        });
        setMarcas([...set].sort());
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (esNuevo) {
      setProducto(null);
      setCargando(false);
      return;
    }
    if (!id) return;
    const tieneFallback = !!productoFallback;
    if (tieneFallback) {
      setProducto(productoFallback);
    } else {
      setCargando(true);
    }
    setCargaFallida(false);
    ProductosService.obtenerPorId(id)
      .then((p) => {
        if (productoInvalido(p)) {
          if (tieneFallback) return;
          showError('No pudimos cargar ese producto (datos incompletos).');
          setCargaFallida(true);
          return;
        }
        setProducto(p);
        limpiarProductoParaEditor(id);
      })
      .catch((e) => {
        if (tieneFallback) return;
        showError(e instanceof Error ? e.message : 'Error al cargar');
        setCargaFallida(true);
      })
      .finally(() => setCargando(false));
  }, [id, esNuevo, productoFallback, showError]);

  /** Por si el fallback en localStorage llega en el mismo tick que el primer render */
  useEffect(() => {
    if (esNuevo || !id || producto) return;
    const fb = leerProductoParaEditor(id);
    if (fb?.id === id && fb.detalle?.trim()) {
      setProducto(fb);
      setCargando(false);
      setCargaFallida(false);
    }
  }, [id, esNuevo, producto]);

  const handleGuardar = async (data: ProductoFormData) => {
    try {
      setGuardando(true);
      if (!esNuevo && !producto) {
        throw new Error('No se pudo cargar el producto para editar. Recargá la página.');
      }
      if (producto) {
        await ProductosService.actualizar({ id: producto.id, ...data });
        showSuccess('Producto actualizado');
      } else {
        const creado = await ProductosService.crear(data);
        showSuccess('Producto creado');
        navigate(adminProductoEditar(creado.id), { replace: true });
        setProducto(creado);
        return;
      }
    } catch (e) {
      showError(e instanceof Error ? e.message : 'Error al guardar');
      throw e;
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminar = async () => {
    if (!producto) return;
    try {
      await ProductosService.eliminar(producto.id);
      showSuccess('Producto eliminado');
      navigate(adminPaths.productos);
    } catch (e) {
      showError(e instanceof Error ? e.message : 'Error al eliminar');
    }
  };

  if (cargando) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center bg-[#f0f0f1]">
        <p className="text-[#646970]">Cargando producto…</p>
      </div>
    );
  }

  if (!esNuevo && !producto) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center bg-[#f0f0f1]">
        <div className="text-center">
          <p className="text-[#646970]">
            {cargaFallida
              ? 'No pudimos cargar el producto para editar.'
              : 'Preparando editor…'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-3 inline-flex items-center rounded-sm border border-[#8c8f94] bg-white px-3 py-1.5 text-sm text-[#2c3338] hover:bg-[#f6f7f7]"
          >
            Recargar
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <EditorProducto
        producto={producto}
        categorias={categorias}
        marcasSugeridas={marcas}
        onGuardar={handleGuardar}
        onEliminar={producto ? handleEliminar : undefined}
        cargando={guardando}
      />
      <ToastContainer toasts={toasts} onHideToast={hideToast} />
    </>
  );
}
