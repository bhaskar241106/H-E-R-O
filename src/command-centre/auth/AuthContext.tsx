import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getPublicSupabaseConfig } from '@trinetra/configuration';
import {
  createTrinetraSupabaseClient,
  TrinetraApiClient,
  type AuthenticatedUserContext,
  type TrinetraRoleCode,
} from '@trinetra/api-client';

export type AuthStatus = 'unauthenticated' | 'authenticated';

const SESSION_KEY = 'trinetra-portal-session';
const VAULT_HASH_KEY = 'trinetra-vip-vault-hash';

async function sha256Hex(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let hash = 2166136261;
  for (let i = 0; i < encoded.length; i += 1) {
    hash ^= encoded[i];
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function buildOperatorContext(
  role: TrinetraRoleCode = 'command_operator',
  fingerprint?: string,
): AuthenticatedUserContext {
  const defaultNames: Record<TrinetraRoleCode, string> = {
    state_admin: 'State Command Administrator',
    command_operator: 'TriNetra VIP Commander',
    analyst: 'Geospatial & Seismic Analyst',
    field_officer: 'Field Response Officer',
    observer: 'Command Observer',
  };
  const label = fingerprint ? `${defaultNames[role]} · 0x${fingerprint.slice(0, 6).toUpperCase()}` : defaultNames[role];
  return {
    userId: '00000000-0000-4000-8000-000000000001',
    email: null,
    fullName: label,
    roles: [role],
    primaryRole: role,
  };
}

function readSessionState(): { role: TrinetraRoleCode; fingerprint?: string } | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { role?: TrinetraRoleCode; fingerprint?: string };
    if (parsed.role) {
      return { role: parsed.role, ...(parsed.fingerprint ? { fingerprint: parsed.fingerprint } : {}) };
    }
    return null;
  } catch {
    return null;
  }
}

export function hasRegisteredVault(): boolean {
  try {
    return Boolean(localStorage.getItem(VAULT_HASH_KEY));
  } catch {
    return false;
  }
}

interface AuthContextValue {
  status: AuthStatus;
  user: AuthenticatedUserContext;
  apiClient: TrinetraApiClient | null;
  isLiveSession: boolean;
  authError: string | null;
  signInWithPassword: (email: string, password: string) => Promise<string | null>;
  signInWithPhrase: (
    words: string[],
    role: TrinetraRoleCode,
    mode: 'unlock' | 'enroll',
  ) => Promise<string | null>;
  resetLocalVault: () => void;
  requestPasswordReset: (email: string) => Promise<{ ok: boolean; message: string }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const stored = readSessionState();
  const [status, setStatus] = useState<AuthStatus>(() => (stored ? 'authenticated' : 'unauthenticated'));
  const [user, setUser] = useState<AuthenticatedUserContext>(() =>
    stored ? buildOperatorContext(stored.role, stored.fingerprint) : buildOperatorContext('command_operator'),
  );
  const [isLiveSession, setIsLiveSession] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const clientBundle = useMemo(() => {
    try {
      const cfg = getPublicSupabaseConfig(import.meta.env);
      const supabase = createTrinetraSupabaseClient(cfg);
      return { supabase, api: new TrinetraApiClient(supabase), error: null as string | null };
    } catch (err) {
      return {
        supabase: null,
        api: null,
        error: err instanceof Error ? err.message : null,
      };
    }
  }, []);

  useEffect(() => {
    if (!clientBundle.supabase || !clientBundle.api) {
      setAuthError(clientBundle.error);
      return;
    }

    let mounted = true;
    const { supabase, api } = clientBundle;

    const loadSession = async () => {
      try {
        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Session check timed out')), 4000),
        );
        const { data, error } = await Promise.race([supabase.auth.getSession(), timeoutPromise]);
        if (!mounted || error || !data.session) return;
        const ctxRes = await Promise.race([api.getCurrentUserContext(), timeoutPromise]);
        if (!mounted) return;
        if (ctxRes.ok) {
          setUser(ctxRes.data);
          setIsLiveSession(true);
          setStatus('authenticated');
        }
      } catch {
        // Keep current portal state without blocking
      }
    };

    void loadSession();

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === 'SIGNED_OUT' || !session) {
        setIsLiveSession(false);
        if (!readSessionState()) {
          setStatus('unauthenticated');
          setUser(buildOperatorContext('command_operator'));
        }
        return;
      }
      if (event !== 'INITIAL_SESSION') {
        void loadSession();
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [clientBundle]);

  const signInWithPassword = useCallback(
    async (email: string, password: string): Promise<string | null> => {
      if (!clientBundle.api) {
        return 'Authentication backend is unavailable. Use 12-Word Phrase Sign-In.';
      }
      const res = await clientBundle.api.signInWithPassword(email.trim(), password);
      if (!res.ok) {
        return res.error.message;
      }
      const ctxRes = await clientBundle.api.getCurrentUserContext();
      if (ctxRes.ok) {
        setUser(ctxRes.data);
      } else {
        setUser(buildOperatorContext('command_operator'));
      }
      try {
        sessionStorage.removeItem(SESSION_KEY);
      } catch {
        // ignore storage errors
      }
      setIsLiveSession(true);
      setStatus('authenticated');
      return null;
    },
    [clientBundle.api],
  );

  const signInWithPhrase = useCallback(
    async (
      words: string[],
      role: TrinetraRoleCode,
      mode: 'unlock' | 'enroll',
    ): Promise<string | null> => {
      const normalized = words.map((w) => w.trim().toLowerCase());
      if (normalized.length !== 12 || normalized.some((w) => !/^[a-z]{2,16}$/.test(w))) {
        return 'Enter all 12 recovery words (letters only, 2–16 chars each).';
      }

      const phraseDigest = await sha256Hex(normalized.join(' '));
      let storedHash: string | null = null;
      try {
        storedHash = localStorage.getItem(VAULT_HASH_KEY);
      } catch {
        storedHash = null;
      }

      if (mode === 'unlock' && storedHash && storedHash !== phraseDigest) {
        return '12-word recovery phrase does not match the registered vault hash on this device.';
      }

      if (mode === 'enroll' || !storedHash) {
        try {
          localStorage.setItem(VAULT_HASH_KEY, phraseDigest);
        } catch {
          // ignore storage errors
        }
      }

      try {
        sessionStorage.setItem(
          SESSION_KEY,
          JSON.stringify({ role, fingerprint: phraseDigest }),
        );
      } catch {
        // ignore storage errors
      }

      setUser(buildOperatorContext(role, phraseDigest));
      setIsLiveSession(false);
      setStatus('authenticated');
      return null;
    },
    [],
  );

  const resetLocalVault = useCallback(() => {
    try {
      localStorage.removeItem(VAULT_HASH_KEY);
    } catch {
      // ignore
    }
  }, []);

  const requestPasswordReset = useCallback(
    async (email: string): Promise<{ ok: boolean; message: string }> => {
      if (!clientBundle.api) {
        return { ok: false, message: 'Password reset service is not configured.' };
      }
      const res = await clientBundle.api.requestPasswordReset(email.trim());
      if (res.ok) {
        return { ok: true, message: 'Reset instructions sent if the officer email is registered.' };
      }
      return { ok: false, message: res.error.message };
    },
    [clientBundle.api],
  );

  const signOut = useCallback(async () => {
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore storage errors
    }
    if (clientBundle.api && isLiveSession) {
      await clientBundle.api.signOut();
    }
    setUser(buildOperatorContext('command_operator'));
    setIsLiveSession(false);
    setStatus('unauthenticated');
  }, [clientBundle.api, isLiveSession]);

  return (
    <AuthContext.Provider
      value={{
        status,
        user,
        apiClient: clientBundle.api,
        isLiveSession,
        authError,
        signInWithPassword,
        signInWithPhrase,
        resetLocalVault,
        requestPasswordReset,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
