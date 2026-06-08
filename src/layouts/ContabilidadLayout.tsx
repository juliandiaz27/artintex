import { NavLink, Outlet } from 'react-router-dom';
import { adminPaths } from '../config/adminPaths';

const tabClass = ({ isActive }: { isActive: boolean }) =>
  [
    'inline-flex items-center rounded-lg px-3 py-2 text-sm font-medium transition',
    isActive
      ? 'bg-slate-900 text-white shadow-sm'
      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
  ].join(' ');

/**
 * Subnavegación dentro de Contabilidad (resumen mensual vs cuentas corrientes).
 */
export function ContabilidadLayout() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">Contabilidad</h1>
        <p className="mt-1 text-sm text-slate-600">
          Resumen por mes y seguimiento de cuentas corrientes.
        </p>
      </header>

      <nav className="flex flex-wrap gap-2 border-b border-slate-200 pb-3" aria-label="Sección contabilidad">
        <NavLink to={adminPaths.contabilidadResumen} end className={tabClass}>
          Resumen del mes
        </NavLink>
        <NavLink to={adminPaths.contabilidadCC} className={tabClass}>
          Cuentas corrientes
        </NavLink>
      </nav>

      <Outlet />
    </div>
  );
}
