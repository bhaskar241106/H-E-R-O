import { useState, type ClipboardEvent, type FormEvent } from 'react';
import type { TrinetraRoleCode } from '@trinetra/api-client';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { Logo, ThemeToggle } from '../../ui/bits';
import { hasRegisteredVault } from '../auth/AuthContext';

/** Standard English mnemonic word pool used solely with crypto.getRandomValues() when creating a fresh VIP key. */
const MNEMONIC_POOL = [
  'abandon', 'ability', 'abstract', 'access', 'acoustic', 'across', 'action', 'actor',
  'actual', 'adapt', 'address', 'adjust', 'advance', 'advice', 'aerial', 'afford',
  'agenda', 'agent', 'ahead', 'alert', 'alpha', 'alpine', 'amber', 'anchor',
  'ancient', 'angle', 'answer', 'antenna', 'arctic', 'arena', 'argue', 'armor',
  'army', 'arrow', 'aspect', 'asset', 'assist', 'atlas', 'atom', 'audit',
  'aurora', 'auto', 'autumn', 'avenue', 'axis', 'badge', 'balance', 'bamboo',
  'banner', 'barrier', 'base', 'basin', 'beacon', 'beauty', 'become', 'beyond',
  'binary', 'blade', 'blanket', 'blast', 'blend', 'blossom', 'border', 'boulder',
  'bound', 'bracket', 'branch', 'brave', 'breeze', 'bridge', 'bright', 'bronze',
  'budget', 'build', 'bullet', 'bundle', 'bunker', 'cabin', 'cable', 'cactus',
  'camera', 'campus', 'canal', 'cancel', 'cannon', 'canopy', 'canvas', 'canyon',
  'carbon', 'cargo', 'carpet', 'carrier', 'cascade', 'castle', 'casual', 'catalog',
  'cause', 'caution', 'cave', 'ceiling', 'center', 'century', 'ceramic', 'chain',
  'chamber', 'channel', 'chaos', 'chapter', 'charge', 'chart', 'check', 'cipher',
  'circle', 'citizen', 'civic', 'claim', 'clarify', 'classic', 'cliff', 'climate',
  'clinic', 'cloud', 'cluster', 'coach', 'coast', 'cobalt', 'code', 'column',
  'combat', 'combine', 'comfort', 'command', 'compact', 'compass', 'confirm', 'connect',
  'console', 'control', 'copper', 'coral', 'core', 'corner', 'corridor', 'cosmic',
  'council', 'counter', 'courage', 'course', 'cradle', 'craft', 'crater', 'credit',
  'crest', 'crisis', 'crystal', 'current', 'custom', 'cycle', 'cyclone', 'daily',
  'damage', 'danger', 'data', 'dawn', 'decide', 'decode', 'deep', 'defense',
  'define', 'degree', 'delta', 'demand', 'depth', 'derive', 'desert', 'design',
  'detail', 'detect', 'device', 'diagram', 'dialog', 'diamond', 'digital', 'direct',
  'display', 'divide', 'domain', 'donor', 'double', 'draft', 'drain', 'drift',
  'drill', 'drive', 'drone', 'eagle', 'earth', 'echo', 'eclipse', 'edge',
  'effort', 'elder', 'electric', 'element', 'elevate', 'ember', 'emerald', 'emerge',
  'enable', 'encode', 'endless', 'energy', 'engine', 'enhance', 'ensure', 'entire',
  'entry', 'epoch', 'equal', 'equip', 'escape', 'estate', 'ethic', 'evening',
  'event', 'evident', 'exact', 'expand', 'expect', 'explain', 'explore', 'export',
  'extend', 'extent', 'extract', 'fabric', 'factor', 'faculty', 'falcon', 'fault',
  'feature', 'federal', 'filter', 'final', 'finder', 'finish', 'fire', 'first',
  'flash', 'fleet', 'flight', 'float', 'flood', 'focus', 'follow', 'force',
  'forest', 'forget', 'format', 'forward', 'fossil', 'foster', 'found', 'frame',
];

function generateRandom12Words(): string[] {
  const bytes = new Uint32Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (v) => MNEMONIC_POOL[v % MNEMONIC_POOL.length]);
}

const VIP_ROLES: Array<{ role: TrinetraRoleCode; label: string }> = [
  { role: 'command_operator', label: 'VIP Commander' },
  { role: 'state_admin', label: 'State Admin' },
  { role: 'analyst', label: 'Seismic Analyst' },
  { role: 'field_officer', label: 'Field Officer' },
  { role: 'observer', label: 'Observer' },
];

export interface LoginScreenProps {
  onSignInWithPassword: (email: string, password: string) => Promise<string | null>;
  onSignInWithPhrase: (
    words: string[],
    role: TrinetraRoleCode,
    mode: 'unlock' | 'enroll',
  ) => Promise<string | null>;
  onResetLocalVault: () => void;
  onRequestPasswordReset: (email: string) => Promise<{ ok: boolean; message: string }>;
  onBackToStory?: (() => void) | undefined;
}

export function LoginScreen({
  onSignInWithPassword,
  onSignInWithPhrase,
  onResetLocalVault,
  onRequestPasswordReset,
  onBackToStory,
}: LoginScreenProps) {
  const [authTab, setAuthTab] = useState<'phrase' | 'create' | 'credentials'>('phrase');
  const [words, setWords] = useState<string[]>(() => Array(12).fill(''));
  const [generatedWords, setGeneratedWords] = useState<string[]>(() => generateRandom12Words());
  const [showWords, setShowWords] = useState(false);
  const [copied, setCopied] = useState(false);
  const [selectedRole, setSelectedRole] = useState<TrinetraRoleCode>('command_operator');
  const [vaultExists, setVaultExists] = useState(() => hasRegisteredVault());

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const filledCount = words.filter((w) => w.trim().length > 0).length;

  const updateWord = (idx: number, raw: string) => {
    const cleaned = raw.trim().split(/\s+/);
    if (cleaned.length > 1) {
      const next = [...words];
      for (let i = 0; i < 12 && idx + i < 12; i += 1) {
        if (cleaned[i]) next[idx + i] = cleaned[i].toLowerCase();
      }
      setWords(next);
      return;
    }
    const next = [...words];
    next[idx] = raw.replace(/\s+/g, '').toLowerCase();
    setWords(next);
  };

  const handlePaste = (idx: number, e: ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData('text');
    const tokens = text
      .trim()
      .split(/[\s,;]+/)
      .filter(Boolean);
    if (tokens.length >= 2) {
      e.preventDefault();
      const next = [...words];
      tokens.slice(0, 12 - idx).forEach((tok, offset) => {
        next[idx + offset] = tok.toLowerCase();
      });
      setWords(next);
      setError(null);
    }
  };

  const handleUnlockPhrase = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    const err = await onSignInWithPhrase(words, selectedRole, 'unlock');
    if (err) setError(err);
    setSubmitting(false);
  };

  const handleEnrollGenerated = async () => {
    setSubmitting(true);
    setError(null);
    const err = await onSignInWithPhrase(generatedWords, selectedRole, 'enroll');
    if (err) setError(err);
    setSubmitting(false);
  };

  const handleCopyGenerated = async () => {
    try {
      await navigator.clipboard.writeText(generatedWords.join(' '));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Clipboard unavailable; please record the 12 words manually.');
    }
  };

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Enter your official officer email and password.');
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
      setError('Enter your officer email first.');
      return;
    }
    setSubmitting(true);
    setError(null);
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
      {/* Ambient orbital glow & AP emblem watermark inspired by Ignite-TriNetra Portal */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="absolute -top-44 left-1/2 h-[560px] w-[820px] -translate-x-1/2 rounded-full opacity-25 blur-3xl"
          style={{
            background:
              'radial-gradient(circle, color-mix(in srgb, var(--color-signal) 55%, transparent) 0%, transparent 70%)',
          }}
        />
        <img
          src="/ap-emblem-watermark.webp"
          alt=""
          className="absolute right-[-5%] bottom-[-8%] h-[420px] w-[420px] object-contain opacity-[0.045] select-none"
        />
      </div>

      {/* Top Portal Bar */}
      <header className="relative z-20 flex h-14 shrink-0 items-center justify-between border-b border-line bg-deep/90 px-4 backdrop-blur-xl sm:px-6">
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
          <span className="hidden rounded-full border border-warn/40 bg-warn/12 px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-warn-t uppercase md:inline-flex">
            VIP Key Vault · 12-Word Auth
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="hidden items-center gap-1.5 rounded-full border border-none/35 bg-none/12 px-3 py-1 font-mono text-[10px] font-semibold text-none-t sm:inline-flex">
            <Activity className="h-3 w-3" />
            <span>USGS 24h Monitor Ready</span>
          </span>
          <ThemeToggle className="!h-8 !w-8 border border-line bg-fill" />
        </div>
      </header>

      {/* Main Split VIP MetaMask-Style Recovery Phrase Portal */}
      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-6 sm:px-6 lg:py-8">
        <div className="grid w-full grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
          {/* Left Side: VIP Identity & Security Briefing */}
          <section className="space-y-5 lg:col-span-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-signal/35 bg-signal/12 px-3 py-1 font-mono text-[11px] font-semibold text-signal uppercase">
              <Wallet className="h-3.5 w-3.5" />
              <span>Zero-Password Cryptographic Gate</span>
            </div>

            <div>
              <h1 className="font-display text-3xl font-bold tracking-tight text-paper sm:text-[2.35rem] sm:leading-[1.12]">
                VIP 12-Word Recovery Phrase Sign-In
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-mist">
                Enter your 12-word MetaMask-style recovery phrase to unlock the TriNetra Unified Command Centre. Your key phrase is hashed locally via SHA-256 and never transmitted or hardcoded.
              </p>
            </div>

            <div className="space-y-2.5 rounded-2xl border border-line bg-panel/80 p-4 text-xs backdrop-blur-xl">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-none-t" />
                <div>
                  <p className="font-semibold text-paper">Paste Full 12-Word Phrase</p>
                  <p className="text-mist">
                    Paste space-separated words into Box #1 to auto-fill all 12 slots immediately, or generate a fresh cryptographic key vault.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 border-t border-line pt-2.5">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-signal" />
                <div>
                  <p className="font-semibold text-paper">One-Way SHA-256 Vault Lock</p>
                  <p className="text-mist">
                    Only the SHA-256 digest is saved in your browser so your recovery words remain strictly yours.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Right Side: MetaMask-Style 12-Phrase Vault Card */}
          <section
            aria-label="VIP 12-Word Recovery Phrase Vault"
            className="rounded-2xl border border-line bg-panel/95 p-5 shadow-2xl backdrop-blur-xl sm:p-6 lg:col-span-7"
          >
            {/* Mode Switcher */}
            <div
              role="tablist"
              aria-label="Sign-In Method"
              className="grid grid-cols-3 gap-1.5 rounded-xl border border-line bg-deep p-1 text-xs"
            >
              <button
                type="button"
                role="tab"
                aria-selected={authTab === 'phrase'}
                onClick={() => {
                  setAuthTab('phrase');
                  setError(null);
                  setNotice(null);
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 font-semibold transition ${
                  authTab === 'phrase'
                    ? 'bg-signal text-white shadow-sm'
                    : 'text-mist hover:text-paper'
                }`}
              >
                <Wallet className="h-3.5 w-3.5" />
                <span>12-Word Phrase</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authTab === 'create'}
                onClick={() => {
                  setAuthTab('create');
                  setError(null);
                  setNotice(null);
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 font-semibold transition ${
                  authTab === 'create'
                    ? 'bg-signal text-white shadow-sm'
                    : 'text-mist hover:text-paper'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Create 12-Word Key</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authTab === 'credentials'}
                onClick={() => {
                  setAuthTab('credentials');
                  setError(null);
                  setNotice(null);
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 font-semibold transition ${
                  authTab === 'credentials'
                    ? 'bg-signal text-white shadow-sm'
                    : 'text-mist hover:text-paper'
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>Officer ID (DB)</span>
              </button>
            </div>

            {authTab === 'phrase' && (
              <form onSubmit={(e) => void handleUnlockPhrase(e)} className="mt-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-bold text-paper">
                      Confirm Secret Recovery Phrase
                    </h2>
                    <p className="text-[11px] text-mist">
                      {vaultExists
                        ? 'Registered device vault detected · enter your 12 recovery words'
                        : 'Enter any 12 recovery words (or generate a new key in the next tab)'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full border border-line bg-deep px-2.5 py-0.5 font-mono text-[10px] text-mist tabular-nums">
                      {filledCount} / 12
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowWords((s) => !s)}
                      className="inline-flex items-center gap-1 rounded-lg border border-line bg-deep px-2 py-1 text-[11px] font-medium text-mist hover:text-paper"
                    >
                      {showWords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      <span>{showWords ? 'Hide' : 'Show'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWords(Array(12).fill(''));
                        setError(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-line bg-deep px-2 py-1 text-[11px] font-medium text-mist hover:text-paper"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Clear</span>
                    </button>
                  </div>
                </div>

                {/* MetaMask-Style 3x4 12-Word Grid */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {words.map((word, idx) => (
                    <label
                      key={idx}
                      className="flex items-center gap-2 rounded-xl border border-line bg-deep px-2.5 py-2 focus-within:border-signal"
                    >
                      <span className="w-5 shrink-0 font-mono text-[11px] font-semibold text-dusk tabular-nums">
                        {idx + 1}.
                      </span>
                      <input
                        type={showWords ? 'text' : 'password'}
                        aria-label={`Recovery word ${idx + 1}`}
                        autoComplete="off"
                        spellCheck={false}
                        value={word}
                        onChange={(e) => updateWord(idx, e.target.value)}
                        onPaste={(e) => handlePaste(idx, e)}
                        placeholder={`word ${idx + 1}`}
                        className="w-full min-w-0 border-0 bg-transparent p-0 font-mono text-xs text-paper placeholder:text-dusk/60 focus:outline-none"
                      />
                    </label>
                  ))}
                </div>

                {/* Role Selector */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-deep/70 px-3 py-2">
                  <span className="text-[11px] font-semibold text-mist">Role Tier:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {VIP_ROLES.map((r) => (
                      <button
                        key={r.role}
                        type="button"
                        onClick={() => setSelectedRole(r.role)}
                        className={`rounded-full px-2.5 py-1 text-[10.5px] font-semibold transition ${
                          selectedRole === r.role
                            ? 'bg-signal text-white'
                            : 'bg-panel text-mist hover:text-paper'
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>

                {error && (
                  <p role="alert" className="rounded-xl border border-lost/40 bg-lost/12 px-3 py-2 text-xs text-lost-t">
                    {error}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn btn-solid flex-1 justify-center !rounded-xl !py-3 text-sm font-semibold disabled:opacity-60"
                  >
                    <span>{submitting ? 'Verifying Phrase...' : 'Unlock Command Centre'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  {vaultExists && (
                    <button
                      type="button"
                      onClick={() => {
                        onResetLocalVault();
                        setVaultExists(false);
                        setError(null);
                        setNotice('Local device vault cleared. Any new 12-word phrase will register fresh.');
                      }}
                      className="rounded-xl border border-line bg-deep px-3 py-3 text-[11px] font-medium text-mist transition hover:text-paper"
                    >
                      Reset Vault
                    </button>
                  )}
                </div>

                {notice && (
                  <p role="status" className="rounded-xl border border-none/40 bg-none/12 px-3 py-2 text-xs text-none-t">
                    {notice}
                  </p>
                )}
              </form>
            )}

            {authTab === 'create' && (
              <div className="mt-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-bold text-paper">
                      Generate New VIP 12-Word Key
                    </h2>
                    <p className="text-[11px] text-mist">
                      Randomized via WebCrypto `getRandomValues()` — copy and store safely before entering.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setGeneratedWords(generateRandom12Words());
                        setCopied(false);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-line bg-deep px-2.5 py-1 text-[11px] font-medium text-mist hover:text-paper"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Regenerate</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopyGenerated()}
                      className="inline-flex items-center gap-1 rounded-lg border border-line bg-deep px-2.5 py-1 text-[11px] font-medium text-signal hover:bg-signal/12"
                    >
                      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      <span>{copied ? 'Copied!' : 'Copy 12 Words'}</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {generatedWords.map((w, idx) => (
                    <div
                      key={`${idx}-${w}`}
                      className="flex items-center gap-2 rounded-xl border border-line bg-deep px-3 py-2"
                    >
                      <span className="font-mono text-[11px] text-dusk tabular-nums">{idx + 1}.</span>
                      <span className="font-mono text-xs font-semibold text-paper">{w}</span>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleEnrollGenerated()}
                  className="btn btn-solid w-full justify-center !rounded-xl !py-3 text-sm font-semibold"
                >
                  <span>Register SHA-256 Vault &amp; Enter Command Centre</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}

            {authTab === 'credentials' && (
              <form onSubmit={(e) => void handlePasswordSubmit(e)} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="officer-email"
                    className="block text-[11px] font-semibold tracking-wider text-mist uppercase"
                  >
                    Official Officer Email
                  </label>
                  <input
                    id="officer-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="officer@trinetra.gov.in"
                    className="mt-1.5 w-full rounded-xl border border-line bg-deep px-3.5 py-2.5 text-sm text-paper placeholder:text-dusk focus:border-signal focus:outline-none"
                  />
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
                      className="text-[11px] font-medium text-signal hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <input
                    id="officer-password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter officer password"
                    className="mt-1.5 w-full rounded-xl border border-line bg-deep px-3.5 py-2.5 text-sm text-paper placeholder:text-dusk focus:border-signal focus:outline-none"
                  />
                </div>

                {error && (
                  <p role="alert" className="rounded-xl border border-lost/40 bg-lost/12 px-3 py-2 text-xs text-lost-t">
                    {error}
                  </p>
                )}

                {notice && (
                  <p role="status" className="rounded-xl border border-none/40 bg-none/12 px-3 py-2 text-xs text-none-t">
                    {notice}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn btn-solid w-full justify-center !rounded-xl !py-3 text-sm font-semibold disabled:opacity-60"
                >
                  <span>{submitting ? 'Authenticating...' : 'Authenticate & Launch'}</span>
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
