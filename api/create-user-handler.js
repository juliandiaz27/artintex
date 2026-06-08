/**
 * Lógica compartida para crear usuario (Vercel y servidor de desarrollo local).
 * Requiere: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
 *
 * Las env se leen en cada request para que en local (ESM) dotenv ya haya
 * cargado .env.local antes de que llegue el POST.
 */

function getSupabaseConfig() {
  return {
    url: process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || 'https://vpkiivrzdyqysjaebfdq.supabase.co',
    anonKey: process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY,
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  };
}

async function getUserIdFromToken(accessToken, config) {
  const res = await fetch(`${config.url}/auth/v1/user`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: config.anonKey,
    },
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data?.id ?? null;
}

/**
 * @param {{ token: string | null, email: string, password: string, role?: string }} opts
 * @returns {Promise<{ statusCode: number, body: object }>}
 */
export async function createUserHandler({ token, email, password, role }) {
  const config = getSupabaseConfig();
  if (!config.serviceRoleKey) {
    return { statusCode: 500, body: { error: 'Configuración: falta SUPABASE_SERVICE_ROLE_KEY' } };
  }

  if (!token) {
    return { statusCode: 401, body: { error: 'Falta token de autorización' } };
  }

  if (!email || typeof email !== 'string' || !email.trim()) {
    return { statusCode: 400, body: { error: 'El email es obligatorio' } };
  }
  if (!password || typeof password !== 'string' || password.length < 6) {
    return { statusCode: 400, body: { error: 'La contraseña debe tener al menos 6 caracteres' } };
  }
  const profileRole = role === 'admin' ? 'admin' : 'user';

  const userId = await getUserIdFromToken(token, config);
  if (!userId) {
    return { statusCode: 401, body: { error: 'Token inválido o expirado' } };
  }

  const { createClient } = await import('@supabase/supabase-js');
  const admin = createClient(config.url, config.serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .single();

  if (profileError || !profile || profile.role !== 'admin') {
    return { statusCode: 403, body: { error: 'Solo un administrador puede crear cuentas' } };
  }

  const { data: newUser, error: createError } = await admin.auth.admin.createUser({
    email: email.trim(),
    password,
    email_confirm: true,
  });

  if (createError) {
    const msg = createError.message || 'Error al crear el usuario';
    if (msg.includes('already registered') || createError.message?.includes('already exists')) {
      return { statusCode: 409, body: { error: 'Ya existe un usuario con ese email' } };
    }
    return { statusCode: 400, body: { error: msg } };
  }

  await admin.from('profiles').insert({
    id: newUser.user.id,
    email: newUser.user.email,
    role: profileRole,
  });

  return {
    statusCode: 201,
    body: { success: true, user: { id: newUser.user.id, email: newUser.user.email } },
  };
}
