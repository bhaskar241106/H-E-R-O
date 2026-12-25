import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getPublicSupabaseConfig } from '@trinetra/configuration';
import {
  createTrinetraSupabaseClient,
  TrinetraApiClient,
  type AuthenticatedUserContext,
} from '@trinetra/api-client';
import { verifyOfficer5Words } from '../utils/officerKeyPdf';

export type AuthStatus = 'unauthenticated' | 'authenticated';

const SESSION_KEY = 'trinetra-officer-session-v1';

function buildOfficerContext(name = 'Command Officer', fingerprint?: string): AuthenticatedUserContext {
  return {
    userId: '00000000-0000-4000-8000-000000000001',
    email: null,
    fullName: fingerprint ? `${name} · 0x${fingerprint.slice(0, 6)}` : name,
    roles: ['command_operator'],
    primaryRole: 'command_operator',
  };
}

function readStoredSession(): { name: string; fingerprint?: string } | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { name?: string; fingerprint?: string };
    if (parsed.name) {
      return { name: parsed.name, ...(parsed.fingerprint ? { fingerprint: parsed.fingerprint } : {}) };
    }
    return null;
  } catch {
    return null;
  }
}

interface AuthContextValue {
  status: AuthStatus;
  user: AuthenticatedUserContext;
  apiClient: TrinetraApiClient | null;
  isLiveSession: boolean;
  authError: string | null;
  signInWithOfficerChallenge: (
    name: string,
    answers: Array<{ index: number; word: string }>,
  ) => Promise<string | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const stored = readStoredSession();
  const [status, setStatus] = useState<AuthStatus>(() => (stored ? 'authenticated' : 'unauthenticated'));
  const [user, setUser] = useState<AuthenticatedUserContext>(() =>
    stored ? buildOfficerContext(stored.name, stored.fingerprint) : buildOfficerContext(),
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
        // Stay on Officer Key gate
      }
    };

    void loadSession();

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === 'SIGNED_OUT' || !session) {
        setIsLiveSession(false);
        if (!readStoredSession()) {
          setStatus('unauthenticated');
          setUser(buildOfficerContext());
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

  const signInWithOfficerChallenge = useCallback(
    async (
      name: string,
      answers: Array<{ index: number; word: string }>,
    ): Promise<string | null> => {
      const matched = await verifyOfficer5Words(name, answers);
      if (!matched) {
        return 'Verification failed — check your registered Name and the 5 keywords from your PDF.';
      }
      try {
        sessionStorage.setItem(
          SESSION_KEY,
          JSON.stringify({ name: matched.displayName, fingerprint: matched.keyFingerprint }),
        );
      } catch {
        // ignore storage errors
      }
      setUser(buildOfficerContext(matched.displayName, matched.keyFingerprint));
      setIsLiveSession(false);
      setStatus('authenticated');
      return null;
    },
    [],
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
    setUser(buildOfficerContext());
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
        signInWithOfficerChallenge,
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
