import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { LoadingScreen } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { BRAND_NAME } from '../brand';

export default function LoginPage() {
  const {
    login,
    isAuthenticated,
    loading: authLoading,
    usesSupabase,
    passwordRecovery,
    isBilling,
  } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname ?? '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  if (authLoading) {
    return <LoadingScreen text="Checking sign-in…" />;
  }

  if (passwordRecovery) {
    return <Navigate to="/reset-password" replace />;
  }

  if (isAuthenticated) {
    return <Navigate to={isBilling ? '/maintenance' : from} replace />;
  }

  async function handleSignIn(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const nextRole = await login(email.trim(), password);
      navigate(nextRole === 'billing' ? '/maintenance' : from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--background)] px-4">
      <div className="w-full max-w-md">
        <div className="flex justify-center mb-8">
          <BrandLogo variant="horizontal" className="max-w-[240px] mx-auto" />
        </div>
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-[var(--radius-xl)] shadow-[var(--shadow-md)] p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2.5 rounded-xl bg-[var(--primary)]/10 text-[var(--primary)]">
              <Lock size={22} />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-[var(--foreground)]">Sign in</h1>
              <p className="text-sm text-[var(--muted)] mt-0.5">{BRAND_NAME} dashboard</p>
            </div>
          </div>

          <form onSubmit={handleSignIn} className="space-y-4">
            <div>
              <label htmlFor="login-id" className="block text-xs font-medium text-[var(--muted)] uppercase tracking-wide mb-1.5">
                {usesSupabase ? 'Email' : 'Username / ID'}
              </label>
              <input
                id="login-id"
                type={usesSupabase ? 'email' : 'text'}
                autoComplete={usesSupabase ? 'email' : 'username'}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30"
                placeholder={usesSupabase ? 'you@example.com' : 'Admin'}
                required
              />
            </div>
            <div>
              <label htmlFor="password" className="block text-xs font-medium text-[var(--muted)] uppercase tracking-wide mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-2.5 pr-11 rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[var(--muted)] hover:text-[var(--foreground)] hover:bg-[var(--sidebar-hover)]"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
            {error && (
              <p className="text-sm text-[var(--danger)] bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-lg px-3 py-2">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={submitting || authLoading}
              className="w-full py-2.5 rounded-xl bg-[var(--primary)] text-white font-semibold text-sm hover:bg-[var(--primary-hover)] disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
