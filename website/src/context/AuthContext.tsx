import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  type AuthRole,
  getAuthToken,
  login as apiLogin,
  setAuthToken,
  verifySession,
} from '../api/client';
import { isSupabaseAuth, supabase } from '../lib/supabase';

interface AuthState {
  token: string | null;
  username: string | null;
  role: AuthRole;
  loading: boolean;
  login: (emailOrUsername: string, password: string) => Promise<AuthRole>;
  logout: () => void;
  requestPasswordReset: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  clearPasswordRecovery: () => void;
  isAuthenticated: boolean;
  usesSupabase: boolean;
  passwordRecovery: boolean;
  isBilling: boolean;
}

const AuthContext = createContext<AuthState | null>(null);

function normalizeRole(role: string | null | undefined, username?: string | null): AuthRole {
  if (role === 'billing') return 'billing';
  if ((username || '').trim().toLowerCase() === 'crazy') return 'billing';
  return 'admin';
}

function applySupabaseSession(
  session: { access_token: string; user: { email?: string | null; id: string } } | null,
  setToken: (t: string | null) => void,
  setUsername: (u: string | null) => void,
  setAuthenticated: (v: boolean) => void,
  setRole: (r: AuthRole) => void,
) {
  if (session?.access_token) {
    setAuthToken(session.access_token);
    setToken(session.access_token);
    setUsername(session.user.email ?? session.user.id);
    setRole('admin');
    setAuthenticated(true);
    return;
  }
  setAuthToken(null);
  setToken(null);
  setUsername(null);
  setRole('admin');
  setAuthenticated(false);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [role, setRole] = useState<AuthRole>('admin');
  const [authenticated, setAuthenticated] = useState(false);
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const authWatchdog = window.setTimeout(() => {
      if (!cancelled) setLoading(false);
    }, 6000);

    async function bootstrap() {
      try {
        if (isSupabaseAuth && supabase) {
          const { data } = await Promise.race([
            supabase.auth.getSession(),
            new Promise<never>((_, reject) => {
              setTimeout(() => reject(new Error('Supabase session check timed out')), 5000);
            }),
          ]);
          if (cancelled) return;
          if (data.session) {
            applySupabaseSession(data.session, setToken, setUsername, setAuthenticated, setRole);
            void verifySession()
              .then((me) => {
                if (!cancelled) {
                  setUsername(me.username);
                  setRole(normalizeRole(me.role, me.username));
                }
              })
              .catch(async (err) => {
                const msg = err instanceof Error ? err.message : '';
                if (!cancelled && supabase && msg.includes('Session expired')) {
                  await supabase.auth.signOut();
                  applySupabaseSession(null, setToken, setUsername, setAuthenticated, setRole);
                }
              });
          } else {
            applySupabaseSession(null, setToken, setUsername, setAuthenticated, setRole);
          }
          return;
        }

        const t = getAuthToken();
        if (!t) return;
        setToken(t);
        setAuthenticated(true);
        verifySession()
          .then((me) => {
            if (!cancelled) {
              setUsername(me.username);
              setRole(normalizeRole(me.role, me.username));
            }
          })
          .catch(() => {
            if (!cancelled) {
              setAuthToken(null);
              setToken(null);
              setUsername(null);
              setRole('admin');
              setAuthenticated(false);
            }
          });
      } catch {
        if (!cancelled) {
          setAuthToken(null);
          setToken(null);
          setUsername(null);
          setRole('admin');
          setAuthenticated(false);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    bootstrap();

    if (isSupabaseAuth && supabase) {
      const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
        if (event === 'PASSWORD_RECOVERY') {
          setPasswordRecovery(true);
        }
        if (session?.access_token) {
          applySupabaseSession(session, setToken, setUsername, setAuthenticated, setRole);
          return;
        }
        if (event === 'SIGNED_OUT') {
          setPasswordRecovery(false);
          applySupabaseSession(null, setToken, setUsername, setAuthenticated, setRole);
        }
      });
      return () => {
        cancelled = true;
        window.clearTimeout(authWatchdog);
        listener.subscription.unsubscribe();
      };
    }

    return () => {
      cancelled = true;
      window.clearTimeout(authWatchdog);
    };
  }, []);

  const login = useCallback(async (emailOrUsername: string, password: string) => {
    if (isSupabaseAuth && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: emailOrUsername.trim(),
        password,
      });
      if (error) throw new Error(error.message);
      const session = data.session;
      if (!session?.access_token) throw new Error('Sign in failed — no session returned');
      setPasswordRecovery(false);
      applySupabaseSession(session, setToken, setUsername, setAuthenticated, setRole);
      void verifySession()
        .then((me) => {
          setUsername(me.username);
          setRole(normalizeRole(me.role, me.username));
        })
        .catch(() => {
          /* Dashboard loads; API errors show in the data banner */
        });
      return 'admin' as AuthRole;
    }

    const res = await apiLogin(emailOrUsername, password);
    const nextRole = normalizeRole(res.role, res.username);
    setAuthToken(res.access_token);
    setToken(res.access_token);
    setUsername(res.username);
    setRole(nextRole);
    setAuthenticated(true);
    // Fresh login always re-shows maintenance popup for Admin
    try {
      sessionStorage.removeItem('maintenance_popup_dismissed');
    } catch {
      /* ignore */
    }
    return nextRole;
  }, []);

  const requestPasswordReset = useCallback(async (email: string) => {
    if (!isSupabaseAuth || !supabase) {
      throw new Error(
        'Email password reset needs Supabase sign-in. Ask your admin to update the dashboard password on the server.',
      );
    }
    const redirectTo = `${window.location.origin}/reset-password`;
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
    if (error) throw new Error(error.message);
  }, []);

  const updatePassword = useCallback(async (password: string) => {
    if (!isSupabaseAuth || !supabase) {
      throw new Error('Password update is only available with Supabase sign-in.');
    }
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw new Error(error.message);
    setPasswordRecovery(false);
  }, []);

  const clearPasswordRecovery = useCallback(() => {
    setPasswordRecovery(false);
  }, []);

  const logout = useCallback(async () => {
    if (isSupabaseAuth && supabase) {
      await supabase.auth.signOut();
    }
    setPasswordRecovery(false);
    setAuthToken(null);
    setToken(null);
    setUsername(null);
    setRole('admin');
    setAuthenticated(false);
    try {
      sessionStorage.removeItem('maintenance_popup_dismissed');
    } catch {
      /* ignore */
    }
  }, []);

  const value = useMemo(
    () => ({
      token,
      username,
      role,
      loading,
      login,
      logout,
      requestPasswordReset,
      updatePassword,
      clearPasswordRecovery,
      isAuthenticated: isSupabaseAuth ? authenticated : Boolean(token),
      usesSupabase: isSupabaseAuth,
      passwordRecovery,
      isBilling: role === 'billing',
    }),
    [
      token,
      username,
      role,
      loading,
      login,
      logout,
      requestPasswordReset,
      updatePassword,
      clearPasswordRecovery,
      authenticated,
      passwordRecovery,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
