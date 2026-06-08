import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '../supabaseClient';
import { supabaseApiError } from '../utils/supabaseRequestLog';

/** Un solo intento: si falla getSession/refresh, mostrar error sin reintentos para no saturar */
const GET_SESSION_TIMEOUT_MS = 15000;

export interface UserProfile {
  id: string;
  email: string;
  role: 'admin' | 'user';
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  loading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  retryAuth: () => void;
  refetchProfile: () => Promise<void>;
  setProfileFromData: (data: UserProfile | null) => void;
  signIn: (email: string, password: string) => Promise<{ error: any }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: any }>;
  updatePassword: (newPassword: string) => Promise<{ error: any }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/** Una sola carga inicial de sesión en toda la app (evita doble run en Strict Mode) */
let initialSessionLoadStarted = false;
let sessionLoadInFlight: Promise<void> | null = null;
let cachedSession: Session | null = null;
let cachedUser: User | null = null;

/** getSession con timeout para evitar espera infinita */
function getSessionWithTimeout(): Promise<{ data: { session: Session | null }; error: unknown }> {
  return Promise.race([
    supabase.auth.getSession().then((r) => ({ data: r.data, error: r.error ?? null })),
    new Promise<{ data: { session: null }; error: unknown }>((_, reject) =>
      setTimeout(() => reject(new Error('Timeout obteniendo sesión')), GET_SESSION_TIMEOUT_MS)
    ),
  ]).catch((err) => ({ data: { session: null }, error: err }));
}

const PROFILE_CACHE_KEY = 'at_profile';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadProfile = async (userId: string, isRetry = false, attempt = 0): Promise<boolean> => {
    const { data, error } = await supabase.from('profiles').select('id, email, role').eq('id', userId).maybeSingle();
    if (error) {
      if (import.meta.env.DEV) {
        console.warn('[Auth] No se pudo cargar el perfil (tabla profiles). Revisá RLS.', error);
      }
      if (supabaseApiError.getLastError()?.url?.includes('profiles')) {
        supabaseApiError.clearError();
      }
      if (!isRetry) {
        await new Promise((r) => setTimeout(r, 400));
        return loadProfile(userId, true, 0);
      }
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 500 + attempt * 500));
        return loadProfile(userId, true, attempt + 1);
      }
      setProfile(null);
      return false;
    }
    if (data && (data.role === 'admin' || data.role === 'user')) {
      const profileData = { id: data.id, email: data.email ?? '', role: data.role };
      setProfile(profileData);
      try {
        sessionStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(profileData));
      } catch (_) {}
      return true;
    }
    setProfile(null);
    return false;
  };

  const loadSession = async () => {
    setLoading(true);
    setAuthError(null);
    try {
      const { data, error } = await getSessionWithTimeout();
      if (error) throw error;
      cachedSession = data.session;
      cachedUser = data.session?.user ?? null;
      setSession(cachedSession);
      setUser(cachedUser);
      setAuthError(null);
      if (cachedUser?.id && data.session) {
        await supabase.auth.setSession({
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token ?? '',
        });
        try {
          const cached = sessionStorage.getItem(PROFILE_CACHE_KEY);
          if (cached) {
            const parsed = JSON.parse(cached) as UserProfile;
            if (parsed.id === cachedUser.id && (parsed.role === 'admin' || parsed.role === 'user')) {
              setProfile(parsed);
            }
          }
        } catch (_) {}
        await new Promise((r) => setTimeout(r, 250));
        await loadProfile(cachedUser.id);
      } else setProfile(null);
    } catch (lastError) {
      setSession(null);
      setUser(null);
      setProfile(null);
      const message =
        lastError instanceof Error ? lastError.message : 'No se pudo conectar con el servidor de autenticación. Revisa CORS y la URL del proyecto.';
      setAuthError(message);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const finishLoading = () => {
      if (!cancelled) setLoading(false);
    };

    const aplicarCacheEnState = () => {
      setSession(cachedSession);
      setUser(cachedUser);
      if (cachedUser?.id && cachedSession) {
        const uid = cachedUser.id;
        const sess = cachedSession;
        try {
          const cached = sessionStorage.getItem(PROFILE_CACHE_KEY);
          if (cached) {
            const parsed = JSON.parse(cached) as UserProfile;
            if (parsed.id === uid && (parsed.role === 'admin' || parsed.role === 'user')) {
              setProfile(parsed);
            }
          }
        } catch (_) {}
        void (async () => {
          await supabase.auth.setSession({
            access_token: sess.access_token,
            refresh_token: sess.refresh_token ?? '',
          });
          await new Promise((r) => setTimeout(r, 200));
          await loadProfile(uid);
        })();
      } else {
        setProfile(null);
      }
    };

    const esperarSesion = async () => {
      if (!sessionLoadInFlight) {
        sessionLoadInFlight = loadSession().finally(() => {
          sessionLoadInFlight = null;
        });
      }
      await sessionLoadInFlight;
      if (!cancelled) aplicarCacheEnState();
    };

    if (initialSessionLoadStarted) {
      if (cachedUser) {
        aplicarCacheEnState();
        finishLoading();
      } else {
        setLoading(true);
        void esperarSesion().finally(finishLoading);
      }
    } else {
      initialSessionLoadStarted = true;
      void esperarSesion().finally(finishLoading);
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      cachedSession = session;
      cachedUser = session?.user ?? null;
      setSession(session);
      setUser(session?.user ?? null);
      setAuthError(null);
      if (session?.user?.id) {
        void (async () => {
          await new Promise((r) => setTimeout(r, 200));
          await loadProfile(session!.user!.id);
        })().catch(() => setProfile(null));
      } else {
        setProfile(null);
        try {
          sessionStorage.removeItem(PROFILE_CACHE_KEY);
        } catch (_) {}
      }
      finishLoading();
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  const retryAuth = () => {
    loadSession().finally(() => setLoading(false));
  };

  const refetchProfile = async () => {
    const uid = user?.id ?? cachedUser?.id;
    if (uid) await loadProfile(uid);
  };

  const setProfileFromData = (data: UserProfile | null) => {
    setProfile(data);
  };

  const clearAuthError = () => setAuthError(null);

  const signIn = async (email: string, password: string) => {
    setAuthError(null);
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (data.session?.user?.id) {
      setSession(data.session);
      setUser(data.session.user);
      await new Promise((r) => setTimeout(r, 300));
      await loadProfile(data.session.user.id).catch(() => setProfile(null));
    }

    return { error };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    cachedSession = null;
    cachedUser = null;
    setSession(null);
    setUser(null);
    setProfile(null);
    setAuthError(null);
    try {
      sessionStorage.removeItem(PROFILE_CACHE_KEY);
    } catch (_) {}
  };

  const resetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    return { error };
  };

  const updatePassword = async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });
    return { error };
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        isAdmin:
          profile?.role === 'admin' ||
          (import.meta.env.DEV && !!user && !loading && profile === null),
        loading,
        authError,
        clearAuthError,
        retryAuth,
        refetchProfile,
        setProfileFromData,
        signIn,
        signOut,
        resetPassword,
        updatePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth debe usarse dentro de un AuthProvider');
  }
  return context;
}
