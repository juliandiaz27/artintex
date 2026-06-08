import { useState, useEffect } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { Sidebar, useMenuItems } from "../components/Sidebar";
import { adminPaths } from "../config/adminPaths";

function navLinkClassMobile(isActive: boolean) {
  return [
    "flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition",
    isActive ? "bg-slate-800 text-white" : "text-slate-200 hover:bg-slate-800/60 hover:text-white",
  ].join(" ");
}
import { Topbar } from "../components/Topbar";

export function AdminLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { main: menuMain, contabilidad: menuContabilidad } = useMenuItems();

  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = "";
      };
    }
  }, [mobileMenuOpen]);

  return (
    <div className="min-h-screen flex bg-slate-100">
      <Sidebar />
      {/* Drawer móvil: solo se monta cuando está abierto para no bloquear clics en ☰ */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="absolute inset-0 bg-black/50"
            aria-label="Cerrar menú"
          />
          <aside className="absolute left-0 top-0 bottom-0 w-64 bg-slate-900 text-slate-100 flex flex-col shadow-xl">
            <div className="h-16 flex items-center justify-between px-4 border-b border-slate-800">
              <span className="font-semibold tracking-tight">Artintex</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white"
                aria-label="Cerrar menú"
              >
                ✕
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {menuMain.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === adminPaths.dashboard}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) => navLinkClassMobile(isActive)}
                >
                  <span>{item.icon}</span>
                  <span>{item.label}</span>
                </NavLink>
              ))}
              {menuContabilidad.length > 0 && (
                <div className="mt-4 border-t border-slate-800/80 pt-3 space-y-1">
                  <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Contabilidad
                  </p>
                  {menuContabilidad.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end === true}
                      onClick={() => setMobileMenuOpen(false)}
                      className={({ isActive }) => navLinkClassMobile(isActive)}
                    >
                      <span>{item.icon}</span>
                      <span>{item.label}</span>
                    </NavLink>
                  ))}
                </div>
              )}
            </nav>
          </aside>
        </div>
      )}
      <div className="flex-1 flex flex-col">
        <Topbar onMenuClick={() => setMobileMenuOpen(true)} />
        <main className="flex-1 px-4 md:px-6 py-4 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
