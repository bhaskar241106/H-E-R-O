import { useState, type FormEvent } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { Logo, ThemeToggle } from '../../ui/bits';

export interface LoginScreenProps {
  onSignInWithPassword: (email: string, password: string) => Promise<string | null>;
  onEnterTelemetrySession: () => void;
  onRequestPasswordReset: (email: string) => Promise<{ ok: boolean; message: string }>;
  onBackToStory?: (() => void) | undefined;
}

export function LoginScreen({
  onSignInWithPassword,
  onEnterTelemetrySession,
  onRequestPasswordReset,
  onBackToStory,
}: LoginScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Please enter your Officer Email / ID and password.');
      return;
    }
    setSubmitting(true);
    setError(null);
    setNotice(null);
    const err = await onSignInWithPassword(email, password);
    if (err) setError(err);
    setSubmitting(false);
  };

  const handleResetPassword = async () => {
    if (!email.trim()) {
      setError('Enter your Command Officer email first to reset password.');
      return;
    }
    setSubmitting(true);
    setError(null);
    setNotice(null);
    const res = await onRequestPasswordReset(email);
    if (res.ok) setNotice(res.message);
    else setError(res.message);
    setSubmitting(false);
  };

  return (
    <div
      data-lenis-prevent
      className="trinetra-command-shell relative flex h-screen w-screen flex-col overflow-y-auto bg-ink text-paper"
    >
      {/* Orbital Ambient Glow + Subtle Emblem Watermark */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="absolute top-1/2 left-1/2 h-[640px] w-[640px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-25 blur-3xl"
          style={{
            background:
              'radial-gradient(circle, color-mix(in srgb, var(--color-signal) 50%, transparent) 0%, color-mix(in srgb, var(--color-cyan) 18%, transparent) 45%, transparent 72%)',
          }}
        />
        <img
          src="/ap-emblem-watermark.webp"
          alt=""
          className="absolute top-1/2 left-1/2 h-[460px] w-[460px] -translate-x-1/2 -translate-y-1/2 object-contain opacity-[0.04] select-none"
        />
      </div>

      {/* Minimal Top Bar */}
      <header className="relative z-20 flex h-14 shrink-0 items-center justify-between border-b border-line bg-deep/80 px-4 backdrop-blur-xl sm:px-6">
        <div className="flex items-center gap-3">
          {onBackToStory && (
            <button
              type="button"
              onClick={onBackToStory}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-fill px-3 py-1.5 text-xs font-medium text-paper transition hover:border-signal/50 hover:bg-chip"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-signal" />
              <span>Globe Story</span>
            </button>
          )}
          <span className="hidden h-5 w-px bg-line sm:inline-block" aria-hidden="true" />
          <Logo className="text-[1.25rem]" />
        </div>

        <div className="flex items-center gap-2.5">
          <span className="hidden items-center gap-1.5 rounded-full border border-none/30 bg-none/10 px-3 py-1 font-mono text-[10px] font-medium text-none-t sm:inline-flex">
            <Activity className="h-3 w-3" />
            <span>USGS Telemetry Online</span>
          </span>
          <ThemeToggle className="!h-8 !w-8 border border-line bg-fill" />
        </div>
      </header>

      {/* Focused Centered Sign-In Experience */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-[430px] space-y-6">
          {/* Header Block */}
          <div className="text-center">
            <div className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-signal/30 bg-signal/10 px-3 py-1 font-mono text-[10.5px] font-semibold tracking-wider text-signal uppercase">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Unified State Command Centre</span>
            </div>
            <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-paper">
              Command Officer Sign-In
            </h1>
            <p className="mt-2 text-sm text-mist">
              Sign in with your official Command Officer credentials to access the operations portal.
            </p>
          </div>

          {/* Sleek Glass Sign-In Card */}
          <section
            aria-label="Command Officer Login Form"
            className="rounded-3xl border border-line bg-panel/90 p-6 shadow-[0_24px_60px_rgba(0,0,0,0.28)] backdrop-blur-2xl sm:p-7"
          >
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div>
                <label
                  htmlFor="officer-email"
                  className="block text-[11px] font-semibold tracking-wider text-mist uppercase"
                >
                  Command Officer Email / ID
                </label>
                <div className="relative mt-1.5">
                  <Mail
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-dusk"
                  />
                  <input
                    id="officer-email"
                    type="email"
                    autoComplete="email"
                    autoFocus
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="officer@trinetra.gov.in"
                    className="w-full rounded-xl border border-line bg-deep py-2.5 pr-3.5 pl-10 text-sm text-paper placeholder:text-dusk focus:border-signal focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="officer-password"
                    className="block text-[11px] font-semibold tracking-wider text-mist uppercase"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => void handleResetPassword()}
                    className="text-[11px] font-medium text-signal transition hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative mt-1.5">
                  <Lock
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-dusk"
                  />
                  <input
                    id="officer-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-xl border border-line bg-deep py-2.5 pr-10 pl-10 text-sm text-paper placeholder:text-dusk focus:border-signal focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-dusk transition hover:text-paper"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-lost/40 bg-lost/12 px-3.5 py-2.5 text-xs font-medium text-lost-t"
                >
                  {error}
                </p>
              )}

              {notice && (
                <p
                  role="status"
                  className="rounded-xl border border-none/40 bg-none/12 px-3.5 py-2.5 text-xs font-medium text-none-t"
                >
                  {notice}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-signal px-5 py-3 text-sm font-semibold text-white shadow-[0_8px_24px_color-mix(in_srgb,var(--color-signal)_35%,transparent)] transition hover:opacity-95 active:scale-[0.99] disabled:opacity-60"
              >
                <span>{submitting ? 'Signing In...' : 'Sign In to Command Centre'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-5 flex items-center justify-between border-t border-line pt-4 text-xs">
              <span className="text-mist">Live public telemetry preview</span>
              <button
                type="button"
                onClick={onEnterTelemetrySession}
                className="inline-flex items-center gap-1 font-semibold text-signal transition hover:underline"
              >
                <span>Continue without DB login</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
