import { useState, useEffect } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import { supabase } from './supabaseClient';
import type { UserProfile } from './contexts/AuthContext';
import { adminPaths } from './config/adminPaths';

export function CuentasPage() {
  const { session, isAdmin, loading: authLoading, refetchProfile, setProfileFromData } = useAuth();
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'admin' | 'user'>('user');
  const [diagnostico, setDiagnostico] = useState<string | null>(null);

  useEffect(() => {
    if (session?.user?.id) refetchProfile();
  }, [session?.user?.id]);

  // Si no sos admin pero tenés sesión, intentar una vez cargar el perfil directo (evita tener que apretar "Ejecutar diagnóstico")
  useEffect(() => {
    if (authLoading || isAdmin || !session?.user?.id) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase.from('profiles').select('id, email, role').eq('id', session.user.id).maybeSingle();
      if (cancelled) return;
      if (!error && data && (data.role === 'admin' || data.role === 'user')) {
        setProfileFromData({ id: data.id, email: data.email ?? '', role: data.role });
      }
    })();
    return () => { cancelled = true; };
  }, [authLoading, isAdmin, session?.user?.id, setProfileFromData]);

  const runDiagnostico = async () => {
    if (!session?.user?.id) return;
    setDiagnostico('Consultando…');
    const { data, error } = await supabase.from('profiles').select('id, email, role').eq('id', session.user.id).maybeSingle();
    if (error) {
      setDiagnostico(`Error: ${error.message} (code: ${error.code})`);
      return;
    }
    if (data == null) {
      setDiagnostico('La API no devolvió ninguna fila (RLS o token).');
      return;
    }
    if (data.role === 'admin' || data.role === 'user') {
      setProfileFromData({ id: data.id, email: data.email ?? '', role: data.role });
    }
    setDiagnostico(`OK: role = "${data.role}" | email = ${data.email ?? 'null'}. Si eras admin, la página debería actualizarse.`);
  };

  useEffect(() => {
    if (!isAdmin) return;
    const load = async () => {
      setLoading(true);
      const { data, error: err } = await supabase.from('profiles').select('id, email, role').order('created_at', { ascending: false });
      if (err) {
        setError('No se pudieron cargar las cuentas.');
        setProfiles([]);
      } else {
        setProfiles((data ?? []).map((r) => ({ id: r.id, email: r.email ?? '', role: r.role })));
        setError(null);
      }
      setLoading(false);
    };
    load();
  }, [isAdmin]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!email.trim() || !password) {
      setError('Completa email y contraseña.');
      return;
    }
    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    setCreating(true);
    try {
      const base = typeof window !== 'undefined' ? window.location.origin : '';
      const res = await fetch(`${base}/api/create-user`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token ?? ''}`,
        },
        body: JSON.stringify({ email: email.trim(), password, role }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? 'Error al crear la cuenta.');
        return;
      }
      setSuccess(`Cuenta creada: ${email.trim()} (${role === 'admin' ? 'Administrador' : 'Empleado'})`);
      setEmail('');
      setPassword('');
      setRole('user');
      const { data: list } = await supabase.from('profiles').select('id, email, role').order('created_at', { ascending: false });
      if (list) setProfiles(list.map((r) => ({ id: r.id, email: r.email ?? '', role: r.role })));
    } catch {
      setError('Error de conexión.');
    } finally {
      setCreating(false);
    }
  };

  if (authLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-slate-500">Cargando…</p>
      </div>
    );
  }

  if (!isAdmin) {
    return <Navigate to={adminPaths.pedidos} replace />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Gestión de cuentas</h1>
        <p className="mt-1 text-sm text-slate-600">
          Creá nuevas cuentas para que otras personas puedan usar el panel. Más adelante podrás limitar qué puede hacer cada una.
        </p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-medium text-slate-900">Crear nueva cuenta</h2>
        <form onSubmit={handleCreate} className="mt-4 flex flex-wrap items-end gap-4">
          <div className="min-w-[200px]">
            <label htmlFor="cuentas-email" className="block text-sm font-medium text-slate-700">
              Email
            </label>
            <input
              id="cuentas-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 shadow-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
              placeholder="nueva@ejemplo.com"
              autoComplete="email"
            />
          </div>
          <div className="min-w-[200px]">
            <label htmlFor="cuentas-password" className="block text-sm font-medium text-slate-700">
              Contraseña
            </label>
            <input
              id="cuentas-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 shadow-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
              placeholder="Mínimo 6 caracteres"
              autoComplete="new-password"
            />
          </div>
          <div className="min-w-[200px]">
            <label htmlFor="cuentas-role" className="block text-sm font-medium text-slate-700">
              Rol
            </label>
            <select
              id="cuentas-role"
              value={role}
              onChange={(e) => setRole(e.target.value as 'admin' | 'user')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 shadow-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
            >
              <option value="user">Empleado</option>
              <option value="admin">Administrador</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={creating}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-slate-800 disabled:opacity-50"
          >
            {creating ? 'Creando…' : 'Crear cuenta'}
          </button>
        </form>
        {error && (
          <p className="mt-3 text-sm text-red-600">
            {error}
            {error.includes('SUPABASE_SERVICE_ROLE_KEY') && (
              <span className="block mt-2 text-slate-600">
                Agregá <code className="bg-slate-100 px-1 rounded">SUPABASE_SERVICE_ROLE_KEY</code> en <code className="bg-slate-100 px-1 rounded">.env.local</code> (desarrollo) o en las variables de entorno de Vercel (producción), luego reiniciá el servidor.
              </span>
            )}
          </p>
        )}
        {success && <p className="mt-3 text-sm text-green-600">{success}</p>}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-medium text-slate-900">Cuentas existentes</h2>
        {loading ? (
          <p className="mt-2 text-sm text-slate-500">Cargando…</p>
        ) : profiles.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">No hay cuentas en la lista.</p>
        ) : (
          <div className="mt-4 overflow-hidden rounded-lg border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-2 text-left text-xs font-medium text-slate-600">Email</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-slate-600">Rol</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {profiles.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-2 text-sm text-slate-900">{p.email}</td>
                    <td className="px-4 py-2">
                      <span className={`inline rounded px-2 py-0.5 text-xs font-medium ${p.role === 'admin' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'}`}>
                        {p.role === 'admin' ? 'Administrador' : 'Usuario'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
