import { useState, type FormEvent } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import { Logo, ThemeToggle } from '../../ui/bits';
import {
  downloadPasswordProtectedKeyPdf,
  enrollOfficerVault,
  findOfficerVault,
  generate12Keywords,
  listRegisteredOfficers,
  pickRandom5Indices,
  type OfficerVaultRecord,
} from '../utils/officerKeyPdf';

export interface LoginScreenProps {
  onSignInWithOfficerChallenge: (
    name: string,
    answers: Array<{ index: number; word: string }>,
  ) => Promise<string | null>;
  onBackToStory?: (() => void) | undefined;
}

export function LoginScreen({
  onSignInWithOfficerChallenge,
  onBackToStory,
}: LoginScreenProps) {
  const [registeredList, setRegisteredList] = useState<OfficerVaultRecord[]>(() =>
    listRegisteredOfficers(),
  );
  const [mode, setMode] = useState<'login' | 'signup'>(() =>
    listRegisteredOfficers().length > 0 ? 'login' : 'signup',
  );

  // First-Time Sign Up (Issue 12-Keyword Key PDF)
  const [signupName, setSignupName] = useState('');
  const [pdfPassword, setPdfPassword] = useState('');
  const [showPdfPwd, setShowPdfPwd] = useState(false);
  const [issuedData, setIssuedData] = useState<{
    record: OfficerVaultRecord;
    keywords: string[];
    pdfPassword: string;
    downloaded: boolean;
  } | null>(null);

  // Officer Login (5-Word PDF Challenge)
  const [loginName, setLoginName] = useState(() => listRegisteredOfficers()[0]?.displayName ?? '');
  const [challengeIndices, setChallengeIndices] = useState<number[]>(() => pickRandom5Indices());
  const [challengeWords, setChallengeWords] = useState<Record<number, string>>({});
  const [showChallengeWords, setShowChallengeWords] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerateKeywordsAndEnroll = async (e: FormEvent) => {
    e.preventDefault();
    if (!signupName.trim()) {
      setError('Enter your Command Officer Name first.');
      return;
    }
    if (pdfPassword.length < 4) {
      setError('Set a PDF password of at least 4 characters to protect your 12 keywords.');
      return;
    }
    setSubmitting(true);
    setError(null);
    const keywords = generate12Keywords();
    const record = await enrollOfficerVault(signupName, keywords);
    setRegisteredList(listRegisteredOfficers());
    setIssuedData({ record, keywords, pdfPassword, downloaded: false });
    setLoginName(record.displayName);
    setSubmitting(false);
  };

  const handleDownloadPdf = () => {
    if (!issuedData) return;
    downloadPasswordProtectedKeyPdf({
      officerName: issuedData.record.displayName,
      pdfPassword: issuedData.pdfPassword,
      keywords: issuedData.keywords,
      fingerprint: issuedData.record.keyFingerprint,
      issuedAt: issuedData.record.createdAt,
    });
    setIssuedData((prev) => (prev ? { ...prev, downloaded: true } : null));
  };

  const handleProceedToLogin = () => {
    if (!issuedData) return;
    setLoginName(issuedData.record.displayName);
    setChallengeIndices(pickRandom5Indices());
    setChallengeWords({});
    setError(null);
    setMode('login');
  };

  const handleRedraw5Positions = () => {
    setChallengeIndices(pickRandom5Indices());
    setChallengeWords({});
    setError(null);
  };

  const matchedOfficer = findOfficerVault(loginName);

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!loginName.trim()) {
      setError('Enter your registered Command Officer Name.');
      return;
    }
    if (!matchedOfficer) {
      setError('Officer name not registered on this device yet. Use First-Time Sign Up first.');
      return;
    }
    const answers = challengeIndices.map((index) => ({
      index,
      word: challengeWords[index] ?? '',
    }));
    if (answers.some((a) => !a.word.trim())) {
      setError('Enter all 5 requested keywords from your password-protected Key PDF.');
      return;
    }
    setSubmitting(true);
    setError(null);
    const err = await onSignInWithOfficerChallenge(loginName, answers);
    if (err) setError(err);
    setSubmitting(false);
  };

  return (
    <div
      data-lenis-prevent
      className="trinetra-command-shell relative flex h-screen w-screen flex-col overflow-y-auto bg-ink text-paper"
    >
      {/* Liquid Morphism Refractive Mesh + Emblem Watermark */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="liquid-orb-a absolute -top-24 left-[18%] h-[480px] w-[480px] opacity-35 blur-3xl"
          style={{
            background:
              'radial-gradient(circle at 35% 35%, color-mix(in srgb, var(--color-signal) 78%, transparent), color-mix(in srgb, var(--color-cyan) 42%, transparent) 55%, transparent 75%)',
          }}
        />
        <div
          className="liquid-orb-b absolute -right-16 -bottom-24 h-[520px] w-[520px] opacity-30 blur-3xl"
          style={{
            background:
              'radial-gradient(circle at 60% 60%, color-mix(in srgb, var(--color-cyan) 65%, transparent), color-mix(in srgb, #6366f1 42%, transparent) 55%, transparent 76%)',
          }}
        />
        <img
          src="/ap-emblem-watermark.webp"
          alt=""
          className="absolute top-1/2 left-1/2 h-[480px] w-[480px] -translate-x-1/2 -translate-y-1/2 object-contain opacity-[0.045] select-none"
        />
      </div>

      {/* Frosted Liquid Top Bar */}
      <header className="relative z-20 flex h-14 shrink-0 items-center justify-between border-b border-line bg-deep/65 px-4 backdrop-blur-2xl sm:px-6">
        <div className="flex items-center gap-3">
          {onBackToStory && (
            <button
              type="button"
              onClick={onBackToStory}
              className="liquid-glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-paper transition hover:scale-[1.02]"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-signal" />
              <span>Globe Story</span>
            </button>
          )}
          <span className="hidden h-5 w-px bg-line sm:inline-block" aria-hidden="true" />
          <Logo className="text-[1.25rem]" />
        </div>

        <div className="flex items-center gap-2.5">
          <span className="liquid-glass-pill hidden items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[10px] font-semibold text-none-t sm:inline-flex">
            <Activity className="h-3 w-3" />
            <span>USGS Telemetry Online</span>
          </span>
          <ThemeToggle className="liquid-glass-pill !h-8 !w-8" />
        </div>
      </header>

      {/* Main Centered Liquid Glass Portal */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-8">
        <div className="w-full max-w-[495px] space-y-5">
          <div className="text-center">
            <div className="liquid-glass-pill mx-auto inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 font-mono text-[10.5px] font-semibold tracking-wider text-signal uppercase">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Command Officer Access</span>
            </div>
            <h1 className="mt-3.5 font-display text-3xl font-bold tracking-tight text-paper sm:text-[2.1rem]">
              {mode === 'signup' ? 'First-Time Sign Up' : 'Command Officer Login'}
            </h1>
            <p className="mt-1.5 text-sm text-mist">
              {mode === 'signup'
                ? 'Register your name and PDF password to issue 12 keywords and download your encrypted Key Card.'
                : 'Enter your registered name and any 5 randomly requested keywords from your password-protected PDF.'}
            </p>
          </div>

          <section
            aria-label={mode === 'signup' ? 'First-Time Officer Sign Up' : 'Officer 5-Word Login'}
            className="liquid-glass-card p-6 sm:p-7"
          >
            {/* Sliding Liquid Segmented Switcher */}
            <div
              role="tablist"
              aria-label="Portal Mode"
              className="liquid-glass-well relative mb-6 grid grid-cols-2 rounded-2xl p-1 text-xs"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] rounded-xl bg-signal shadow-[0_6px_18px_color-mix(in_srgb,var(--color-signal)_42%,transparent)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{
                  transform: mode === 'login' ? 'translateX(0%)' : 'translateX(100%)',
                }}
              />
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 font-semibold transition-colors ${
                  mode === 'login' ? 'text-white' : 'text-mist hover:text-paper'
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>Officer Login</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                onClick={() => {
                  setMode('signup');
                  setError(null);
                }}
                className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 font-semibold transition-colors ${
                  mode === 'signup' ? 'text-white' : 'text-mist hover:text-paper'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>First-Time Sign Up</span>
              </button>
            </div>

            {mode === 'signup' ? (
              !issuedData ? (
                <form onSubmit={(e) => void handleGenerateKeywordsAndEnroll(e)} className="space-y-4">
                  <div>
                    <label
                      htmlFor="signup-officer-name"
                      className="block text-[11px] font-semibold tracking-wider text-mist uppercase"
                    >
                      Command Officer Name
                    </label>
                    <div className="liquid-glass-well relative mt-1.5 rounded-2xl">
                      <User
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-dusk"
                      />
                      <input
                        id="signup-officer-name"
                        type="text"
                        autoFocus
                        value={signupName}
                        onChange={(e) => setSignupName(e.target.value)}
                        placeholder="e.g. Bhaskar Rao"
                        className="w-full rounded-2xl border-0 bg-transparent py-2.5 pr-3.5 pl-10 text-sm text-paper placeholder:text-dusk focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="signup-pdf-password"
                      className="block text-[11px] font-semibold tracking-wider text-mist uppercase"
                    >
                      Set PDF Password
                    </label>
                    <div className="liquid-glass-well relative mt-1.5 rounded-2xl">
                      <Lock
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-dusk"
                      />
                      <input
                        id="signup-pdf-password"
                        type={showPdfPwd ? 'text' : 'password'}
                        value={pdfPassword}
                        onChange={(e) => setPdfPassword(e.target.value)}
                        placeholder="Password to lock downloaded PDF"
                        className="w-full rounded-2xl border-0 bg-transparent py-2.5 pr-10 pl-10 text-sm text-paper placeholder:text-dusk focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPdfPwd((s) => !s)}
                        aria-label={showPdfPwd ? 'Hide PDF password' : 'Show PDF password'}
                        className="absolute top-1/2 right-3 -translate-y-1/2 text-dusk transition hover:text-paper"
                      >
                        {showPdfPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  {error && (
                    <p
                      role="alert"
                      className="rounded-2xl border border-lost/40 bg-lost/12 px-3.5 py-2.5 text-xs font-medium text-lost-t backdrop-blur-md"
                    >
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="liquid-cta-btn flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    <span>{submitting ? 'Generating 12 Keywords...' : 'Generate 12 Keywords'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="liquid-glass-well flex items-center justify-between gap-2 rounded-2xl border-none/30 px-3.5 py-2.5 text-xs">
                    <div>
                      <p className="font-semibold text-paper">
                        Key Card Ready · {issuedData.record.displayName}
                      </p>
                      <p className="font-mono text-[10.5px] text-none-t">
                        Vault 0x{issuedData.record.keyFingerprint} · PDF Encrypted
                      </p>
                    </div>
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-none-t" />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {issuedData.keywords.map((kw, idx) => (
                      <div
                        key={idx}
                        className="liquid-glass-well flex items-center gap-1.5 rounded-xl px-2.5 py-2"
                      >
                        <span className="font-mono text-[10px] font-semibold text-signal">
                          #{idx + 1}
                        </span>
                        <span className="truncate font-mono text-xs font-semibold text-paper">
                          {kw}
                        </span>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    className="liquid-cta-btn flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold text-white"
                  >
                    <Download className="h-4 w-4" />
                    <span>
                      {issuedData.downloaded
                        ? 'Download Key PDF Again'
                        : 'Download Password-Protected PDF'}
                    </span>
                  </button>

                  <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setIssuedData(null);
                        setPdfPassword('');
                      }}
                      className="font-medium text-mist transition hover:text-paper"
                    >
                      Register another officer
                    </button>
                    <button
                      type="button"
                      onClick={handleProceedToLogin}
                      className="inline-flex items-center gap-1 font-semibold text-signal hover:underline"
                    >
                      <span>Proceed to Login</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )
            ) : (
              <form onSubmit={(e) => void handleLoginSubmit(e)} className="space-y-4">
                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="login-officer-name"
                      className="block text-[11px] font-semibold tracking-wider text-mist uppercase"
                    >
                      Command Officer Name
                    </label>
                    {registeredList.length > 0 && (
                      <span
                        className={`font-mono text-[10px] font-semibold ${
                          matchedOfficer ? 'text-none-t' : 'text-mist'
                        }`}
                      >
                        {matchedOfficer ? 'Vault Found' : `${registeredList.length} registered`}
                      </span>
                    )}
                  </div>
                  <div className="liquid-glass-well relative mt-1.5 rounded-2xl">
                    <User
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-dusk"
                    />
                    <input
                      id="login-officer-name"
                      type="text"
                      autoFocus
                      value={loginName}
                      onChange={(e) => setLoginName(e.target.value)}
                      placeholder="Enter your registered name"
                      className="w-full rounded-2xl border-0 bg-transparent py-2.5 pr-3.5 pl-10 text-sm text-paper placeholder:text-dusk focus:outline-none"
                    />
                  </div>
                </div>

                {/* 5 Randomly Selected Positions from the 12-Keyword PDF */}
                <div className="liquid-glass-well space-y-2.5 rounded-2xl p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-wider text-paper uppercase">
                      Enter 5 Keywords From Your PDF
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowChallengeWords((s) => !s)}
                        className="liquid-glass-pill inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-medium text-mist transition hover:text-paper"
                      >
                        {showChallengeWords ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                        <span>{showChallengeWords ? 'Hide' : 'Show'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleRedraw5Positions}
                        title="Draw 5 new random word positions"
                        className="liquid-glass-pill inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-medium text-mist transition hover:text-paper"
                      >
                        <RefreshCw className="h-3 w-3" />
                        <span>New 5</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {challengeIndices.map((idx) => (
                      <label
                        key={idx}
                        className="liquid-glass-well flex items-center gap-2 rounded-xl px-3 py-2"
                      >
                        <span className="shrink-0 font-mono text-[11px] font-bold text-signal">
                          Word #{idx + 1}
                        </span>
                        <input
                          type={showChallengeWords ? 'text' : 'password'}
                          aria-label={`Word #${idx + 1}`}
                          autoComplete="off"
                          spellCheck={false}
                          value={challengeWords[idx] ?? ''}
                          onChange={(e) =>
                            setChallengeWords((prev) => ({ ...prev, [idx]: e.target.value }))
                          }
                          placeholder="keyword"
                          className="w-full min-w-0 border-0 bg-transparent p-0 font-mono text-xs text-paper placeholder:text-dusk/60 focus:outline-none"
                        />
                      </label>
                    ))}
                  </div>
                </div>

                {error && (
                  <p
                    role="alert"
                    className="rounded-2xl border border-lost/40 bg-lost/12 px-3.5 py-2.5 text-xs font-medium text-lost-t backdrop-blur-md"
                  >
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="liquid-cta-btn flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
                >
                  <span>{submitting ? 'Verifying 5 Keywords...' : 'Verify & Login'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
