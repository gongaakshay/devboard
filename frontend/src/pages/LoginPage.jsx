import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { IconEye, IconEyeOff, IconLock, IconShieldCheck } from '@tabler/icons-react';
import { Logo } from '../components/ui/Logo';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useAuth } from '../auth/AuthContext';

export function LoginPage() {
  const { user, loading, login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (loading) {
    return (
      <main className="grid min-h-full place-items-center bg-ink-50 px-4 dark:bg-[#101319]">
        <p role="status" className="text-[13px] text-ink-500">Checking your session…</p>
      </main>
    );
  }
  if (user) return <Navigate to="/" replace />;

  async function submit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(username.trim(), password);
      setPassword('');
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (loginError) {
      setError(loginError.status === 401
        ? 'The username or password is incorrect.'
        : (loginError.message || 'Unable to sign in. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-full flex-col items-center justify-center bg-ink-50 px-4 py-8 dark:bg-[#101319]">
      <div className="w-full max-w-[390px]">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <section className="db-card overflow-hidden rounded-xl border-t-2 border-t-accent p-5 sm:p-7">
          <div className="mb-6 flex items-start gap-3">
            <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent-subtle text-accent dark:bg-accent/15">
              <IconLock size={19} stroke={1.7} />
            </div>
            <div className="min-w-0">
              <p className="db-eyebrow mb-1">Workspace access</p>
              <h1 className="text-[23px] font-semibold tracking-[-0.035em]">Sign in to DevBoard</h1>
              <p className="mt-1.5 text-[13px] text-ink-500 dark:text-ink-400">
                Use your assigned workspace account.
              </p>
            </div>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <Input
              label="Username"
              name="username"
              autoComplete="username"
              autoFocus
              required
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="Your username"
            />
            <div className="relative">
              <Input
                label="Password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Your password"
                className="pr-10"
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((visible) => !visible)}
                className="absolute right-2 top-[28px] inline-flex h-7 w-7 items-center justify-center rounded text-ink-400 transition-colors hover:bg-ink-50 hover:text-ink-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 dark:hover:bg-white/5 dark:hover:text-white"
              >
                {showPassword ? <IconEyeOff size={16} /> : <IconEye size={16} />}
              </button>
            </div>
            {error && (
              <p role="alert" className="rounded-lg border border-danger/20 bg-danger-bg px-3 py-2.5 text-[12px] text-[#A32D2D] dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-300">
                {error}
              </p>
            )}
            <Button type="submit" disabled={submitting || !username.trim() || !password} className="mt-1 w-full">
              {submitting ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>

          <div className="mt-5 flex items-center justify-center gap-1.5 border-t border-ink-100 pt-4 text-[11px] text-ink-400 dark:border-white/10">
            <IconShieldCheck size={14} />
              Private workspace · Registration is disabled
          </div>
        </section>
        <p className="mt-4 text-center text-[11px] text-ink-400">
          Contact your workspace administrator if you need access.
        </p>
      </div>
    </main>
  );
}
