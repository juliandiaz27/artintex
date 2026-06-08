import { isSupabaseConfigured } from '../../supabaseClient';

export function EnvSetupBanner() {
  if (import.meta.env.PROD || isSupabaseConfigured) return null;

  return (
    <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-sm text-amber-900">
      Modo desarrollo sin Supabase: copiá <code className="font-mono text-xs">.env.example</code> a{' '}
      <code className="font-mono text-xs">.env.local</code> y completá las credenciales.
    </div>
  );
}
