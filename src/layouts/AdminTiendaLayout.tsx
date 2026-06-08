import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { adminPaths } from '../config/adminPaths';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `block px-4 py-2 rounded text-sm font-medium ${
    isActive ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
  }`;

export function AdminTiendaLayout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const logout = async () => {
    await signOut();
    navigate(adminPaths.login);
  };

  return (
    <div className="min-h-screen bg-slate-100 flex">
      <aside className="w-56 bg-white border-r border-slate-200 flex flex-col shrink-0">
        <div className="p-4 border-b">
          <Link to="/" className="text-sm font-bold text-slate-900">
            ← Volver al sitio
          </Link>
          <p className="text-xs text-slate-500 mt-2">Administrador</p>
          <p className="text-sm font-semibold text-at-accent">Artintex</p>
        </div>
        <nav className="p-3 space-y-1 flex-1">
          <NavLink to={adminPaths.productos} className={linkClass}>
            Productos
          </NavLink>
          <NavLink to={adminPaths.pedidos} className={linkClass}>
            Pedidos
          </NavLink>
        </nav>
        <div className="p-4 border-t text-xs text-slate-500">
          <p className="truncate mb-2">{user?.email}</p>
          <button
            type="button"
            onClick={logout}
            className="text-red-600 hover:underline font-medium"
          >
            Cerrar sesión
          </button>
        </div>
      </aside>
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}

