import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import { useToast } from './hooks/useToast';
import { ToastContainer } from './components/ui/ToastContainer';
import { adminPaths } from './config/adminPaths';

export function ResetPasswordPage() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [cargando, setCargando] = useState(false);
  const [searchParams] = useSearchParams();
  const { updatePassword, user } = useAuth();
  const navigate = useNavigate();
  const { toasts, hideToast, showError, showSuccess } = useToast();

  useEffect(() => {
    // Verificar que hay un token en la URL (viene del email de recuperación)
    const token = searchParams.get('token');
    if (!token && !user) {
      showError('Enlace inválido o expirado');
      setTimeout(() => navigate('/login'), 2000);
    }
  }, [searchParams, user, navigate, showError]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (password.length < 6) {
      showError('La contraseña debe tener al menos 6 caracteres');
      return;
    }

    if (password !== confirmPassword) {
      showError('Las contraseñas no coinciden');
      return;
    }

    setCargando(true);
    try {
      const { error } = await updatePassword(password);
      if (error) {
        showError(error.message || 'Error al actualizar la contraseña');
      } else {
        showSuccess('Contraseña actualizada correctamente. Redirigiendo...');
        setTimeout(() => {
          navigate(adminPaths.dashboard);
        }, 1500);
      }
    } catch (err) {
      showError('Error inesperado al actualizar la contraseña');
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm border">
        <div className="flex flex-col items-center gap-2 mb-6">
          <div className="h-14 w-14 rounded-full bg-slate-900 text-slate-50 flex items-center justify-center text-xl font-semibold">
            R
          </div>
          <h1 className="text-xl font-semibold tracking-tight">
            Restablecer Contraseña
          </h1>
          <p className="text-sm text-slate-500 text-center">
            Ingresa tu nueva contraseña
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label htmlFor="password" className="text-sm font-medium text-slate-700">
              Nueva Contraseña
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={cargando}
              minLength={6}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:bg-slate-50 disabled:cursor-not-allowed"
              placeholder="Mínimo 6 caracteres"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="confirmPassword" className="text-sm font-medium text-slate-700">
              Confirmar Contraseña
            </label>
            <input
              id="confirmPassword"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              disabled={cargando}
              minLength={6}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:bg-slate-50 disabled:cursor-not-allowed"
              placeholder="Repite la contraseña"
            />
          </div>
          <button
            type="submit"
            disabled={cargando}
            className="mt-2 w-full rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:bg-slate-400 disabled:cursor-not-allowed transition-colors"
          >
            {cargando ? 'Actualizando...' : 'Actualizar Contraseña'}
          </button>
        </form>
        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="text-sm text-slate-600 hover:text-slate-900 underline"
          >
            Volver al login
          </button>
        </div>
      </div>
      <ToastContainer toasts={toasts} onHideToast={hideToast} />
    </div>
  );
}

