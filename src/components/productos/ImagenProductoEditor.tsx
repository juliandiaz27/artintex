import { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  listarImagenesEnProductos,
  listarImagenesStorage,
  subirImagenProducto,
  type ImagenBiblioteca,
} from '../../services/productoImagenService';
import { isSupabaseConfigured } from '../../supabaseClient';

interface ImagenProductoEditorProps {
  imagenUrl: string;
  slugBase: string;
  onChange: (url: string) => void;
  disabled?: boolean;
}

type TabBiblioteca = 'storage' | 'productos';

export function ImagenProductoEditor({
  imagenUrl,
  slugBase,
  onChange,
  disabled = false,
}: ImagenProductoEditorProps) {
  const inputId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState('');
  const [mostrarUrl, setMostrarUrl] = useState(false);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [tab, setTab] = useState<TabBiblioteca>('storage');
  const [buscar, setBuscar] = useState('');
  const [cargandoBiblioteca, setCargandoBiblioteca] = useState(false);
  const [storageItems, setStorageItems] = useState<ImagenBiblioteca[]>([]);
  const [productoItems, setProductoItems] = useState<ImagenBiblioteca[]>([]);
  const [paginaStorage, setPaginaStorage] = useState(0);
  const [hayMasStorage, setHayMasStorage] = useState(false);

  const cargarStorage = useCallback(async (pagina: number, append: boolean) => {
    const { items, hayMas } = await listarImagenesStorage(pagina);
    setStorageItems((prev) => (append ? [...prev, ...items] : items));
    setHayMasStorage(hayMas);
    setPaginaStorage(pagina);
  }, []);

  const abrirBiblioteca = async () => {
    setModalAbierto(true);
    setError('');
    setCargandoBiblioteca(true);
    try {
      const [enProductos] = await Promise.all([
        listarImagenesEnProductos(),
        cargarStorage(0, false),
      ]);
      setProductoItems(enProductos);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar la biblioteca.');
    } finally {
      setCargandoBiblioteca(false);
    }
  };

  const cerrarBiblioteca = () => {
    setModalAbierto(false);
    setBuscar('');
  };

  const elegirImagen = (url: string) => {
    onChange(url);
    cerrarBiblioteca();
  };

  const onArchivo = async (file: File | undefined) => {
    if (!file || disabled) return;
    setError('');
    setSubiendo(true);
    try {
      const url = await subirImagenProducto(file, slugBase);
      onChange(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al subir la imagen.');
    } finally {
      setSubiendo(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const itemsVisibles = (tab === 'storage' ? storageItems : productoItems).filter((item) =>
    item.nombre.toLowerCase().includes(buscar.toLowerCase())
  );

  useEffect(() => {
    if (!modalAbierto) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cerrarBiblioteca();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalAbierto]);

  if (!isSupabaseConfigured) {
    return (
      <div className="space-y-2">
        <p className="text-xs text-[#646970]">Configurá Supabase para subir imágenes.</p>
        <label className="block text-xs font-medium text-[#1d2327] mb-1">URL de la imagen</label>
        <input
          type="url"
          value={imagenUrl}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          className="w-full border border-[#8c8f94] rounded-sm px-2 py-1.5 text-xs"
        />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {imagenUrl ? (
        <div className="border border-[#c3c4c7] p-2 bg-white flex justify-center">
          <img src={imagenUrl} alt="" className="max-h-40 max-w-full object-contain" />
        </div>
      ) : (
        <div className="h-32 border border-dashed border-[#c3c4c7] flex items-center justify-center text-xs text-[#646970]">
          Sin imagen
        </div>
      )}

      <input
        ref={fileRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        className="sr-only"
        disabled={disabled || subiendo}
        onChange={(e) => void onArchivo(e.target.files?.[0])}
      />

      <div className="flex flex-col gap-2">
        <button
          type="button"
          disabled={disabled || subiendo}
          onClick={() => fileRef.current?.click()}
          className="w-full py-2 text-sm bg-[#2271b1] hover:bg-[#135e96] text-white rounded-sm disabled:opacity-50"
        >
          {subiendo ? 'Subiendo…' : 'Subir imagen'}
        </button>
        <button
          type="button"
          disabled={disabled || subiendo}
          onClick={() => void abrirBiblioteca()}
          className="w-full py-2 text-sm border border-[#8c8f94] bg-white rounded-sm hover:bg-[#f6f7f7] disabled:opacity-50"
        >
          Elegir de la biblioteca
        </button>
        {imagenUrl && (
          <button
            type="button"
            disabled={disabled || subiendo}
            onClick={() => onChange('')}
            className="w-full py-1.5 text-sm text-[#b32d2e] hover:underline disabled:opacity-50"
          >
            Quitar imagen
          </button>
        )}
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}

      <button
        type="button"
        className="text-xs text-[#2271b1] hover:underline"
        onClick={() => setMostrarUrl((v) => !v)}
      >
        {mostrarUrl ? 'Ocultar URL manual' : 'Pegar URL manualmente'}
      </button>
      {mostrarUrl && (
        <input
          type="url"
          value={imagenUrl}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          placeholder="https://..."
          className="w-full border border-[#8c8f94] rounded-sm px-2 py-1.5 text-xs"
        />
      )}

      {modalAbierto && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="biblioteca-imagenes-titulo"
          onClick={cerrarBiblioteca}
        >
          <div
            className="bg-white w-full max-w-2xl max-h-[85vh] flex flex-col rounded-sm shadow-xl border border-[#c3c4c7]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#c3c4c7] bg-[#f6f7f7]">
              <h4 id="biblioteca-imagenes-titulo" className="text-sm font-semibold text-[#1d2327]">
                Biblioteca de imágenes
              </h4>
              <button
                type="button"
                onClick={cerrarBiblioteca}
                className="text-[#646970] hover:text-[#1d2327] text-lg leading-none px-2"
                aria-label="Cerrar"
              >
                ×
              </button>
            </div>

            <div className="px-4 pt-3 flex gap-2 border-b border-[#c3c4c7]">
              <button
                type="button"
                onClick={() => setTab('storage')}
                className={`px-3 py-1.5 text-xs border-b-2 -mb-px ${
                  tab === 'storage'
                    ? 'border-[#2271b1] text-[#2271b1] font-medium'
                    : 'border-transparent text-[#646970]'
                }`}
              >
                Supabase Storage
              </button>
              <button
                type="button"
                onClick={() => setTab('productos')}
                className={`px-3 py-1.5 text-xs border-b-2 -mb-px ${
                  tab === 'productos'
                    ? 'border-[#2271b1] text-[#2271b1] font-medium'
                    : 'border-transparent text-[#646970]'
                }`}
              >
                Usadas en productos
              </button>
            </div>

            <div className="px-4 py-2">
              <input
                type="search"
                value={buscar}
                onChange={(e) => setBuscar(e.target.value)}
                placeholder="Buscar por nombre…"
                className="w-full border border-[#8c8f94] rounded-sm px-2 py-1.5 text-xs"
              />
            </div>

            <div className="flex-1 overflow-y-auto px-4 pb-4 min-h-[200px]">
              {cargandoBiblioteca ? (
                <p className="text-xs text-[#646970] py-8 text-center">Cargando…</p>
              ) : itemsVisibles.length === 0 ? (
                <p className="text-xs text-[#646970] py-8 text-center">No hay imágenes para mostrar.</p>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {itemsVisibles.map((item) => (
                    <button
                      key={`${item.origen}-${item.url}`}
                      type="button"
                      onClick={() => elegirImagen(item.url)}
                      className={`aspect-square border rounded-sm p-1 bg-white hover:border-[#2271b1] flex items-center justify-center overflow-hidden ${
                        imagenUrl === item.url ? 'border-[#2271b1] ring-2 ring-[#2271b1]/30' : 'border-[#c3c4c7]'
                      }`}
                      title={item.nombre}
                    >
                      <img src={item.url} alt="" className="max-h-full max-w-full object-contain" loading="lazy" />
                    </button>
                  ))}
                </div>
              )}
              {tab === 'storage' && hayMasStorage && !cargandoBiblioteca && (
                <button
                  type="button"
                  className="mt-3 w-full py-2 text-xs border border-[#8c8f94] rounded-sm hover:bg-[#f6f7f7]"
                  onClick={() => {
                    setCargandoBiblioteca(true);
                    void cargarStorage(paginaStorage + 1, true)
                      .catch((e) =>
                        setError(e instanceof Error ? e.message : 'Error al cargar más imágenes.')
                      )
                      .finally(() => setCargandoBiblioteca(false));
                  }}
                >
                  Cargar más
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
