import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import { useToast } from './hooks/useToast';
import { ToastContainer } from './components/ui/ToastContainer';
import { adminPaths } from './config/adminPaths';

export function ChangePasswordPage() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [cargando, setCargando] = useState(false);
  const { updatePassword } = useAuth();
  const navigate = useNavigate();
  const { toasts, hideToast, showError, showSuccess } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword.length < 6) {
      showError('La contraseña debe tener al menos 6 caracteres');
      return;
    }

    if (newPassword !== confirmPassword) {
      showError('Las contraseñas no coinciden');
      return;
    }

    setCargando(true);
    try {
      const { error } = await updatePassword(newPassword);
      if (error) {
        showError(error.message || 'Error al actualizar la contraseña');
      } else {
        showSuccess('Contraseña actualizada correctamente');
        // Limpiar formulario
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }
    } catch (err) {
      showError('Error inesperado al actualizar la contraseña');
    } finally {
      setCargando(false);
    }
  };

  return (
    <>
      <section className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Cambiar Contraseña</h2>
          <p className="text-sm text-slate-600">
            Actualiza tu contraseña de acceso al sistema
          </p>
        </div>

        <div className="rounded-xl bg-white shadow-sm border border-slate-200 p-6 max-w-2xl">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="newPassword" className="text-sm font-medium text-slate-700">
                Nueva Contraseña
              </label>
              <input
                id="newPassword"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                disabled={cargando}
                minLength={6}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:bg-slate-50 disabled:cursor-not-allowed"
                placeholder="Mínimo 6 caracteres"
              />
              <p className="text-xs text-slate-500">La contraseña debe tener al menos 6 caracteres</p>
            </div>

            <div className="space-y-1">
              <label htmlFor="confirmPassword" className="text-sm font-medium text-slate-700">
                Confirmar Nueva Contraseña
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

            <div className="flex items-center gap-3 pt-4">
              <button
                type="submit"
                disabled={cargando}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:bg-slate-400 disabled:cursor-not-allowed transition-colors"
              >
                {cargando ? 'Actualizando...' : 'Actualizar Contraseña'}
              </button>
              <button
                type="button"
                onClick={() => navigate(adminPaths.dashboard)}
                disabled={cargando}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:bg-slate-50 disabled:cursor-not-allowed transition-colors"
              >
                Cancelar
              </button>
            </div>
          </form>
        </div>
      </section>
      <ToastContainer toasts={toasts} onHideToast={hideToast} />
    </>
  );
}

