import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { AdminLayout } from './layouts/AdminLayout';
import { ContabilidadLayout } from './layouts/ContabilidadLayout';
import { supabaseApiError } from './utils/supabaseRequestLog';
import { ADMIN_BASE, LEGACY_ADMIN_BASE, adminPaths } from './config/adminPaths';
import { LoginPage } from './LoginPage';
import { DashboardPage } from './DashboardPage';
import { ProductosPage } from './ProductosPage';
import { HomeDestacadosPage } from './pages/admin/HomeDestacadosPage';
import { ProductoEditorPage } from './pages/admin/ProductoEditorPage';
import { PedidosAdminPage } from './pages/admin/PedidosAdminPage';
import { ClientesWebPage } from './pages/admin/ClientesWebPage';
import { CuentasPage } from './CuentasPage';
import { ResumenMesPage } from './ResumenMesPage';
import { CuentasCorrientesPage } from './CuentasCorrientesPage';
import { CuentasCorrientesDetallePage } from './CuentasCorrientesDetallePage';
import { ChangePasswordPage } from './ChangePasswordPage';
import { ResetPasswordPage } from './ResetPasswordPage';
import { EnvSetupBanner } from './components/admin/EnvSetupBanner';
import { ProdEnvMissing } from './components/admin/ProdEnvMissing';
import { isSupabaseConfigured } from './supabaseClient';

function ApiErrorBanner() {
  const [error, setError] = useState(supabaseApiError.getLastError());
  useEffect(() => supabaseApiError.subscribe(setError), []);
  if (!error) return null;
  return (
    <div className="bg-amber-600 text-white px-4 py-2 flex items-center justify-between gap-4 text-sm z-[100] relative">
      <span>{error.message}</span>
      <button
        type="button"
        onClick={() => supabaseApiError.clearError()}
        className="shrink-0 px-2 py-1 rounded bg-white/20 hover:bg-white/30"
      >
        Cerrar
      </button>
    </div>
  );
}

function redirectTrasLogin(isAdmin: boolean, from: ReturnType<typeof useLocation>['state']): string {
  const dest = (from as { from?: { pathname?: string; search?: string; hash?: string } } | null)?.from;
  if (dest?.pathname && dest.pathname.startsWith(ADMIN_BASE)) {
    return `${dest.pathname}${dest.search ?? ''}${dest.hash ?? ''}`;
  }
  return isAdmin ? adminPaths.dashboard : adminPaths.pedidos;
}

function ProtectedAdmin({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-slate-900" />
      </div>
    );
  }
  if (!user) return <Navigate to={adminPaths.login} state={{ from: location }} replace />;
  return <>{children}</>;
}

function AdminLoginRoute() {
  const { user, loading, isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => {
    if (!loading && user) {
      navigate(redirectTrasLogin(isAdmin, location.state), { replace: true });
    }
  }, [user, loading, isAdmin, navigate, location.state]);
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-at-dark">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-at-primary" />
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-at-dark">
      <LoginPage />
    </div>
  );
}

function AppRoutes() {
  return (
    <Routes>
      <Route index element={<Navigate to={adminPaths.login} replace />} />
      <Route path={`${LEGACY_ADMIN_BASE}/*`} element={<Navigate to="/" replace />} />
      <Route path={adminPaths.login} element={<AdminLoginRoute />} />
      <Route
        path={ADMIN_BASE}
        element={
          <ProtectedAdmin>
            <AdminLayout />
          </ProtectedAdmin>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="productos" element={<ProductosPage />} />
        <Route path="productos/destacados-inicio" element={<HomeDestacadosPage />} />
        <Route path="productos/nuevo" element={<ProductoEditorPage />} />
        <Route path="productos/editar/:id" element={<ProductoEditorPage />} />
        <Route path="pedidos" element={<PedidosAdminPage />} />
        <Route path="clientes-web" element={<ClientesWebPage />} />
        <Route path="cuentas" element={<CuentasPage />} />
        <Route path="cambiar-contraseña" element={<ChangePasswordPage />} />
        <Route path="contabilidad" element={<ContabilidadLayout />}>
          <Route path="resumen-mes" element={<ResumenMesPage />} />
          <Route path="cuentas-corrientes" element={<CuentasCorrientesPage />} />
          <Route path="cuentas-corrientes/:clienteId" element={<CuentasCorrientesDetallePage />} />
        </Route>
        {/* Rutas deshabilitadas → redirigen al dashboard */}
        <Route path="clientes" element={<Navigate to={adminPaths.clientesWeb} replace />} />
        <Route path="presupuestos" element={<Navigate to={adminPaths.pedidos} replace />} />
        <Route path="remitos" element={<Navigate to={adminPaths.pedidos} replace />} />
        <Route path="vendedores" element={<Navigate to={adminPaths.dashboard} replace />} />
      </Route>

      <Route path="/login" element={<Navigate to={adminPaths.login} replace />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  if (import.meta.env.PROD && !isSupabaseConfigured) {
    return <ProdEnvMissing />;
  }

  return (
    <AuthProvider>
      <EnvSetupBanner />
      <ApiErrorBanner />
      <AppRoutes />
    </AuthProvider>
  );
}

export default App;
