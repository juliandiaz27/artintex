import { useAuth } from '../contexts/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import { adminPaths } from '../config/adminPaths';

interface TopbarProps {
  /** Solo móvil: abre el menú lateral al tocar ☰ */
  onMenuClick?: () => void;
}

export function Topbar({ onMenuClick }: TopbarProps) {
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    if (confirm('¿Estás seguro de cerrar sesión?')) {
      await signOut();
      navigate('/login');
    }
  };

  const getInitials = (email: string) => {
    return email
      .split('@')[0]
      .substring(0, 2)
      .toUpperCase();
  };

  return (
    <header className="h-16 flex items-center justify-between px-4 md:px-6 border-b bg-white print:hidden">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-md border bg-white text-slate-700 hover:bg-slate-50"
          aria-label="Abrir menú"
        >
          ☰
        </button>
        <h1 className="text-lg font-semibold tracking-tight hidden sm:block">
          Panel de gestión
        </h1>
        <Link
          to={`${adminPaths.pedidos}?nuevo=1`}
          className="inline-flex items-center gap-2 rounded-lg bg-at-primary px-3 py-2 text-sm font-medium text-white hover:bg-at-primary-hover transition-colors"
        >
          + Cargar pedido
        </Link>
      </div>
      <div className="flex items-center gap-3">
        <div className="text-right hidden sm:block">
          <p className="text-xs text-slate-500">
            {profile?.role === 'admin' ? 'Administrador' : profile?.role === 'user' ? 'Empleado' : 'Usuario autenticado'}
          </p>
          <p className="text-sm font-medium text-slate-800 truncate max-w-[200px]">
            {user?.email || 'Usuario'}
          </p>
        </div>
        <Link
          to={adminPaths.cambiarPassword}
          className="hidden sm:inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          title="Cambiar contraseña"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
          </svg>
          Cambiar contraseña
        </Link>
        <button
          onClick={handleLogout}
          className="hidden sm:inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          title="Cerrar sesión"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          Salir
        </button>
        <div className="h-9 w-9 rounded-full bg-slate-200 flex items-center justify-center text-sm font-semibold text-slate-700">
          {user?.email ? getInitials(user.email) : 'R'}
        </div>
      </div>
    </header>
  );
}
