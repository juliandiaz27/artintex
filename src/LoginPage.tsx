import { useState, useEffect } from 'react';
import { useAuth } from './contexts/AuthContext';
import { useNavigate, useLocation } from 'react-router-dom';
import { useToast } from './hooks/useToast';
import { ToastContainer } from './components/ui/ToastContainer';
import { adminPaths, ADMIN_BASE } from './config/adminPaths';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cargando, setCargando] = useState(false);
  const [mostrarRecuperar, setMostrarRecuperar] = useState(false);
  const { signIn, resetPassword, user, loading, authError, retryAuth, isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { toasts, hideToast, showError, showSuccess } = useToast();

  const getAuthErrorMessage = (error: any) => {
    const msg = (error?.message ?? '').toString();
    if (!msg) return 'Error al iniciar sesión. Verifica tus credenciales.';

    // Supabase (o el navegador) devuelve esto cuando la request fue bloqueada o no pudo conectar
    // (CORS/origen no permitido en Supabase Auth, URL mal configurada, DNS, red, etc.).
    if (msg.toLowerCase().includes('failed to fetch')) {
      return [
        'No se pudo conectar con Supabase desde este sitio.',
        'Revisá:',
        '- En Supabase → Authentication → URL Configuration: Site URL = tu dominio de producción y en Redirect URLs agregá https://tu-dominio.com/**',
        '- En el deploy (Vercel): `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` correctas y en Production.',
      ].join('\n');
    }

    return msg;
  };

  // Redirigir si ya está autenticado (volver a la ruta que intentaba abrir)
  useEffect(() => {
    if (!loading && user) {
      const dest = (location.state as { from?: { pathname?: string; search?: string; hash?: string } } | null)?.from;
      const ruta =
        dest?.pathname && dest.pathname.startsWith(ADMIN_BASE)
          ? `${dest.pathname}${dest.search ?? ''}${dest.hash ?? ''}`
          : isAdmin
            ? adminPaths.dashboard
            : adminPaths.pedidos;
      navigate(ruta, { replace: true });
    }
  }, [user, loading, isAdmin, navigate, location.state]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCargando(true);

    try {
      const { error } = await signIn(email, password);

      if (error) {
        showError(getAuthErrorMessage(error));
        setCargando(false);
        return;
      }

      // Redirigir al dashboard después de login exitoso
      navigate(
        (() => {
          const dest = (location.state as { from?: { pathname?: string; search?: string; hash?: string } } | null)?.from;
          if (dest?.pathname && dest.pathname.startsWith(ADMIN_BASE)) {
            return `${dest.pathname}${dest.search ?? ''}${dest.hash ?? ''}`;
          }
          return isAdmin ? adminPaths.dashboard : adminPaths.pedidos;
        })()
      );
    } catch (err) {
      showError('Error inesperado al iniciar sesión');
      setCargando(false);
    }
  };

  const handleRecuperarPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      showError('Por favor ingresa tu email');
      return;
    }

    setCargando(true);
    try {
      const { error } = await resetPassword(email);
      if (error) {
        showError(error.message || 'Error al enviar el email de recuperación');
      } else {
        showSuccess('Se ha enviado un email con instrucciones para recuperar tu contraseña. Revisa tu bandeja de entrada.');
        setMostrarRecuperar(false);
      }
    } catch (err) {
      showError('Error inesperado al recuperar contraseña');
    } finally {
      setCargando(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-slate-900"></div>
          <p className="mt-2 text-sm text-slate-600">Cargando...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm border">
        {authError && (
          <div className="mb-4 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-sm flex flex-col gap-2">
            <p className="whitespace-pre-line">{authError}</p>
            <button
              type="button"
              onClick={() => retryAuth()}
              className="self-start px-3 py-1.5 rounded-md bg-amber-600 text-white text-sm font-medium hover:bg-amber-700"
            >
              Reintentar conexión
            </button>
          </div>
        )}
        <div className="flex flex-col items-center gap-2 mb-6">
          <div className="h-14 w-14 rounded-full bg-at-primary text-white flex items-center justify-center text-xl font-semibold">
            AT
          </div>
          <h1 className="text-xl font-semibold tracking-tight">
            Acceso administrador — Artintex
          </h1>
          <p className="text-sm text-slate-500 text-center">
            Panel interno para gestión de clientes, productos y pedidos.
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label htmlFor="email" className="text-sm font-medium text-slate-700">
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={cargando}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:bg-slate-50 disabled:cursor-not-allowed"
              placeholder="tu@email.com"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="password" className="text-sm font-medium text-slate-700">
              Contraseña
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={cargando}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:bg-slate-50 disabled:cursor-not-allowed"
              placeholder="••••••••"
            />
          </div>
          <button
            type="submit"
            disabled={cargando}
            className="mt-2 w-full rounded-lg bg-at-primary px-3 py-2 text-sm font-medium text-white hover:bg-at-primary-hover disabled:bg-slate-400 disabled:cursor-not-allowed transition-colors"
          >
            {cargando ? 'Ingresando...' : 'Ingresar'}
          </button>
        </form>

        {!mostrarRecuperar ? (
          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => setMostrarRecuperar(true)}
              className="text-sm text-slate-600 hover:text-slate-900 underline"
            >
              ¿Olvidaste tu contraseña?
            </button>
          </div>
        ) : (
          <div className="mt-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900 mb-2">Recuperar contraseña</h3>
            <p className="text-xs text-slate-600 mb-3">
              Ingresa tu email y te enviaremos un enlace para restablecer tu contraseña.
            </p>
            <form onSubmit={handleRecuperarPassword} className="space-y-3">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={cargando}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:bg-slate-50 disabled:cursor-not-allowed"
                placeholder="tu@email.com"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={cargando}
                  className="flex-1 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed transition-colors"
                >
                  {cargando ? 'Enviando...' : 'Enviar enlace'}
                </button>
                <button
                  type="button"
                  onClick={() => setMostrarRecuperar(false)}
                  disabled={cargando}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:bg-slate-50 disabled:cursor-not-allowed transition-colors"
                >
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        )}
        <p className="mt-6 pt-4 border-t border-slate-200 text-center text-sm text-slate-500 font-medium">
          Versión {typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "—"}
        </p>
      </div>
      <ToastContainer toasts={toasts} onHideToast={hideToast} />
    </div>
  );
}
