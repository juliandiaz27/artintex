export function ProdEnvMissing() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4">
      <div className="max-w-md rounded-xl bg-white border border-slate-200 p-8 shadow-sm text-center">
        <h1 className="text-lg font-semibold text-slate-900">Configuración incompleta</h1>
        <p className="mt-2 text-sm text-slate-600">
          Faltan <code className="font-mono text-xs">VITE_SUPABASE_URL</code> y{' '}
          <code className="font-mono text-xs">VITE_SUPABASE_ANON_KEY</code> en el entorno de producción.
        </p>
      </div>
    </div>
  );
}
