import { useMemo } from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { adminPaths } from "../config/adminPaths";

export type MenuItem = {
  to: string;
  label: string;
  icon: string;
  adminOnly?: boolean;
  end?: boolean;
};

export const menuItems: MenuItem[] = [
  { to: adminPaths.dashboard, label: "Dashboard", icon: "📊", adminOnly: true },
  { to: adminPaths.productos, label: "Productos", icon: "📦" },
  { to: adminPaths.pedidos, label: "Pedidos web", icon: "🛒" },
  { to: adminPaths.clientesWeb, label: "Clientes web", icon: "🛍️" },
  { to: adminPaths.cuentas, label: "Cuentas", icon: "👤", adminOnly: true },
];

export const contabilidadMenuItems: MenuItem[] = [];

export function useMenuItems() {
  const { isAdmin } = useAuth();
  return useMemo(() => {
    const main = menuItems.filter((item) => (item.adminOnly ? isAdmin : true));
    return { main, contabilidad: [] as MenuItem[] };
  }, [isAdmin]);
}

function navLinkClass(isActive: boolean) {
  return [
    "flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition",
    isActive ? "bg-slate-800 text-white" : "text-slate-200 hover:bg-slate-800/60 hover:text-white",
  ].join(" ");
}

export function Sidebar() {
  const { main, contabilidad } = useMenuItems();

  return (
    <aside className="hidden md:flex md:flex-col w-64 bg-slate-900 text-slate-100 print:hidden">
      <div className="h-16 flex items-center px-6 border-b border-slate-800">
        <span className="font-semibold tracking-tight">Artintex</span>
      </div>
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {main.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === adminPaths.dashboard}
            className={({ isActive }) => navLinkClass(isActive)}
          >
            <span>{item.icon}</span>
            <span>{item.label}</span>
          </NavLink>
        ))}

        {contabilidad.length > 0 && (
          <div className="mt-4 border-t border-slate-800/80 pt-3 space-y-1">
            <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Contabilidad
            </p>
            {contabilidad.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end === true}
                className={({ isActive }) => navLinkClass(isActive)}
              >
                <span>{item.icon}</span>
                <span>{item.label}</span>
              </NavLink>
            ))}
          </div>
        )}
      </nav>
      <div className="px-3 py-2 border-t border-slate-800">
        <p className="text-xs text-slate-500">Versión {typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "—"}</p>
      </div>
    </aside>
  );
}
