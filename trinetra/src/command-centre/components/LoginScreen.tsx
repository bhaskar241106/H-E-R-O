import { useState, type FormEvent } from 'react';
import {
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
      className="trinetra-login-shell relative flex h-screen w-screen flex-col overflow-y-auto"
    >
      {/* Subtle Warm Refractive Liquid Orbs + Crest Watermark (Zero Blue / Zero Neon) */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="liquid-orb-a absolute -top-28 left-[14%] h-[520px] w-[520px] opacity-55 blur-3xl"
          style={{
            background:
              'radial-gradient(circle at 38% 38%, rgb(206 184 148 / 0.24), rgb(168 148 118 / 0.08) 55%, transparent 74%)',
          }}
        />
        <div
          className="liquid-orb-b absolute -right-20 -bottom-28 h-[560px] w-[560px] opacity-50 blur-3xl"
          style={{
            background:
              'radial-gradient(circle at 60% 60%, rgb(174 164 150 / 0.2), rgb(120 132 118 / 0.08) 56%, transparent 76%)',
          }}
        />
        <img
          src="/ap-emblem-watermark.webp"
          alt=""
          className="absolute top-1/2 left-1/2 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 object-contain opacity-[0.04] select-none"
        />
      </div>

      {/* Minimal Floating Top Bar */}
      <header className="relative z-20 mx-auto flex h-16 w-full max-w-5xl shrink-0 items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-3">
          {onBackToStory && (
            <button
              type="button"
              onClick={onBackToStory}
              className="liquid-glass-pill inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-[var(--login-ink)] transition hover:opacity-85"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[var(--login-accent)]" />
              <span>Globe Story</span>
            </button>
          )}
          <Logo className="text-[1.28rem]" />
        </div>

        <ThemeToggle className="liquid-glass-pill !h-9 !w-9 rounded-full text-[var(--login-ink)]" />
      </header>

      {/* Main Split Curved Liquid Glass Card */}
      <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-4 pb-10 sm:px-6">
        <section
          aria-label={mode === 'signup' ? 'First-Time Officer Sign Up' : 'Officer 5-Word Login'}
          className="liquid-glass-card grid w-full grid-cols-1 gap-6 p-5 sm:p-8 lg:grid-cols-12 lg:gap-8 lg:p-10"
        >
          {/* Left Editorial Rail: Emblem + Calm Monolith Step Guide */}
          <div className="flex flex-col justify-between gap-6 border-b border-[var(--login-edge)] pb-6 lg:col-span-5 lg:border-r lg:border-b-0 lg:pr-8 lg:pb-0">
            <div>
              <span className="liquid-glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-semibold tracking-wider text-[var(--login-accent)] uppercase">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Command Officer Portal</span>
              </span>

              <h1 className="mt-5 font-display text-3xl font-semibold tracking-tight text-[var(--login-ink)] sm:text-[2.2rem] sm:leading-[1.12]">
                {mode === 'signup' ? 'First-Time Sign Up' : 'Command Officer Login'}
              </h1>

              <p className="mt-3 text-sm leading-relaxed text-[var(--login-muted)]">
                {mode === 'signup'
                  ? 'Generate your 12-keyword recovery set and lock it inside an encrypted personal PDF.'
                  : 'Enter your registered name and match the 5 randomly chosen words from your Key PDF.'}
              </p>
            </div>

            <ol className="space-y-2.5 text-xs">
              <li
                className={`liquid-glass-well flex items-center gap-3 rounded-[22px] px-4 py-3 ${
                  mode === 'signup' && !issuedData ? 'ring-1 ring-[var(--login-accent)]/40' : ''
                }`}
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--login-pill)] font-mono text-[11px] font-semibold text-[var(--login-ink)]">
                  01
                </span>
                <div>
                  <p className="font-semibold text-[var(--login-ink)]">Name &amp; PDF Password</p>
                  <p className="text-[11px] text-[var(--login-muted)]">Issue 12 private recovery keywords</p>
                </div>
              </li>
              <li
                className={`liquid-glass-well flex items-center gap-3 rounded-[22px] px-4 py-3 ${
                  mode === 'signup' && issuedData ? 'ring-1 ring-[var(--login-accent)]/40' : ''
                }`}
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--login-pill)] font-mono text-[11px] font-semibold text-[var(--login-ink)]">
                  02
                </span>
                <div>
                  <p className="font-semibold text-[var(--login-ink)]">Encrypted Key Card PDF</p>
                  <p className="text-[11px] text-[var(--login-muted)]">Download &amp; keep offline</p>
                </div>
              </li>
              <li
                className={`liquid-glass-well flex items-center gap-3 rounded-[22px] px-4 py-3 ${
                  mode === 'login' ? 'ring-1 ring-[var(--login-accent)]/40' : ''
                }`}
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--login-pill)] font-mono text-[11px] font-semibold text-[var(--login-ink)]">
                  03
                </span>
                <div>
                  <p className="font-semibold text-[var(--login-ink)]">5-of-12 Challenge Login</p>
                  <p className="text-[11px] text-[var(--login-muted)]">Verify 5 random words to enter</p>
                </div>
              </li>
            </ol>
          </div>

          {/* Right Action Workspace */}
          <div className="flex flex-col justify-center lg:col-span-7">
            {/* Curved Pill Segmented Switcher */}
            <div
              role="tablist"
              aria-label="Portal Mode"
              className="liquid-glass-well relative mb-6 grid grid-cols-2 rounded-full p-1.5 text-xs"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1.5 bottom-1.5 left-1.5 w-[calc(50%-0.375rem)] rounded-full bg-[var(--login-cta-bg)] shadow-md transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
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
                className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2.5 font-semibold transition-colors ${
                  mode === 'login'
                    ? 'text-[var(--login-cta-ink)]'
                    : 'text-[var(--login-muted)] hover:text-[var(--login-ink)]'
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
                className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2.5 font-semibold transition-colors ${
                  mode === 'signup'
                    ? 'text-[var(--login-cta-ink)]'
                    : 'text-[var(--login-muted)] hover:text-[var(--login-ink)]'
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
                      className="ml-1 block text-[11px] font-semibold tracking-wider text-[var(--login-muted)] uppercase"
                    >
                      Command Officer Name
                    </label>
                    <div className="liquid-glass-well relative mt-1.5 rounded-[22px]">
                      <User
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[var(--login-muted)]"
                      />
                      <input
                        id="signup-officer-name"
                        type="text"
                        autoFocus
                        value={signupName}
                        onChange={(e) => setSignupName(e.target.value)}
                        placeholder="e.g. Bhaskar Rao"
                        className="w-full rounded-[22px] border-0 bg-transparent py-3 pr-4 pl-11 text-sm text-[var(--login-ink)] placeholder:text-[var(--login-muted)]/60 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="signup-pdf-password"
                      className="ml-1 block text-[11px] font-semibold tracking-wider text-[var(--login-muted)] uppercase"
                    >
                      Set PDF Password
                    </label>
                    <div className="liquid-glass-well relative mt-1.5 rounded-[22px]">
                      <Lock
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[var(--login-muted)]"
                      />
                      <input
                        id="signup-pdf-password"
                        type={showPdfPwd ? 'text' : 'password'}
                        value={pdfPassword}
                        onChange={(e) => setPdfPassword(e.target.value)}
                        placeholder="Password to lock downloaded PDF"
                        className="w-full rounded-[22px] border-0 bg-transparent py-3 pr-11 pl-11 text-sm text-[var(--login-ink)] placeholder:text-[var(--login-muted)]/60 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPdfPwd((s) => !s)}
                        aria-label={showPdfPwd ? 'Hide PDF password' : 'Show PDF password'}
                        className="absolute top-1/2 right-4 -translate-y-1/2 text-[var(--login-muted)] transition hover:text-[var(--login-ink)]"
                      >
                        {showPdfPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  {error && (
                    <p
                      role="alert"
                      className="rounded-[20px] border border-lost/40 bg-lost/10 px-4 py-2.5 text-xs font-medium text-lost-t"
                    >
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="liquid-cta-btn mt-2 flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold disabled:opacity-60"
                  >
                    <span>{submitting ? 'Generating 12 Keywords...' : 'Generate 12 Keywords'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="liquid-glass-well flex items-center justify-between gap-2 rounded-[22px] px-4 py-3 text-xs">
                    <div>
                      <p className="font-semibold text-[var(--login-ink)]">
                        Key Card Ready · {issuedData.record.displayName}
                      </p>
                      <p className="font-mono text-[10.5px] text-[var(--login-accent)]">
                        Vault 0x{issuedData.record.keyFingerprint} · PDF Password Protected
                      </p>
                    </div>
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-none-t" />
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    {issuedData.keywords.map((kw, idx) => (
                      <div
                        key={idx}
                        className="liquid-glass-well flex items-center gap-2 rounded-[18px] px-3 py-2.5"
                      >
                        <span className="font-mono text-[10px] font-semibold text-[var(--login-accent)]">
                          #{idx + 1}
                        </span>
                        <span className="truncate font-mono text-xs font-semibold text-[var(--login-ink)]">
                          {kw}
                        </span>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    className="liquid-cta-btn flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold"
                  >
                    <Download className="h-4 w-4" />
                    <span>
                      {issuedData.downloaded
                        ? 'Download Key PDF Again'
                        : 'Download Password-Protected PDF'}
                    </span>
                  </button>

                  <div className="flex items-center justify-between gap-2 px-1 pt-1 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setIssuedData(null);
                        setPdfPassword('');
                      }}
                      className="font-medium text-[var(--login-muted)] transition hover:text-[var(--login-ink)]"
                    >
                      Register another officer
                    </button>
                    <button
                      type="button"
                      onClick={handleProceedToLogin}
                      className="inline-flex items-center gap-1 font-semibold text-[var(--login-ink)] hover:underline"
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
                  <div className="ml-1 flex items-center justify-between">
                    <label
                      htmlFor="login-officer-name"
                      className="block text-[11px] font-semibold tracking-wider text-[var(--login-muted)] uppercase"
                    >
                      Command Officer Name
                    </label>
                    {registeredList.length > 0 && (
                      <span className="font-mono text-[10px] font-semibold text-[var(--login-accent)]">
                        {matchedOfficer ? 'Vault Found' : `${registeredList.length} registered`}
                      </span>
                    )}
                  </div>
                  <div className="liquid-glass-well relative mt-1.5 rounded-[22px]">
                    <User
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[var(--login-muted)]"
                    />
                    <input
                      id="login-officer-name"
                      type="text"
                      autoFocus
                      value={loginName}
                      onChange={(e) => setLoginName(e.target.value)}
                      placeholder="Enter your registered name"
                      className="w-full rounded-[22px] border-0 bg-transparent py-3 pr-4 pl-11 text-sm text-[var(--login-ink)] placeholder:text-[var(--login-muted)]/60 focus:outline-none"
                    />
                  </div>
                </div>

                {/* 5 Randomly Selected Positions from the 12-Keyword PDF */}
                <div className="liquid-glass-well space-y-3 rounded-[26px] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-wider text-[var(--login-ink)] uppercase">
                      Enter 5 Keywords From Your PDF
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowChallengeWords((s) => !s)}
                        className="liquid-glass-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-medium text-[var(--login-muted)] transition hover:text-[var(--login-ink)]"
                      >
                        {showChallengeWords ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                        <span>{showChallengeWords ? 'Hide' : 'Show'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleRedraw5Positions}
                        title="Draw 5 new random word positions"
                        className="liquid-glass-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-medium text-[var(--login-muted)] transition hover:text-[var(--login-ink)]"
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
                        className="liquid-glass-well flex items-center gap-2.5 rounded-[18px] px-3.5 py-2.5"
                      >
                        <span className="shrink-0 rounded-full bg-[var(--login-pill)] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--login-accent)]">
                          #{idx + 1}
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
                          className="w-full min-w-0 border-0 bg-transparent p-0 font-mono text-xs text-[var(--login-ink)] placeholder:text-[var(--login-muted)]/60 focus:outline-none"
                        />
                      </label>
                    ))}
                  </div>
                </div>

                {error && (
                  <p
                    role="alert"
                    className="rounded-[20px] border border-lost/40 bg-lost/10 px-4 py-2.5 text-xs font-medium text-lost-t"
                  >
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="liquid-cta-btn flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold disabled:opacity-60"
                >
                  <span>{submitting ? 'Verifying 5 Keywords...' : 'Verify & Login'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
