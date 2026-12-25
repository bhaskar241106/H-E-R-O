import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getPublicSupabaseConfig } from '@trinetra/configuration';
import {
  createTrinetraSupabaseClient,
  TrinetraApiClient,
  type AuthenticatedUserContext,
} from '@trinetra/api-client';

export type AuthStatus = 'unauthenticated' | 'authenticated';

const GUEST_SESSION_KEY = 'trinetra-telemetry-session';

const PUBLIC_OPERATOR_USER: AuthenticatedUserContext = {
  userId: '00000000-0000-4000-8000-000000000001',
  email: null,
  fullName: 'Command Officer (Live Telemetry)',
  roles: ['command_operator'],
  primaryRole: 'command_operator',
};

function hasPublicSession(): boolean {
  try {
    return sessionStorage.getItem(GUEST_SESSION_KEY) === '1';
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
  enterTelemetrySession: () => void;
  requestPasswordReset: (email: string) => Promise<{ ok: boolean; message: string }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>(() =>
    hasPublicSession() ? 'authenticated' : 'unauthenticated',
  );
  const [user, setUser] = useState<AuthenticatedUserContext>(PUBLIC_OPERATOR_USER);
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
        if (!hasPublicSession()) {
          setStatus('unauthenticated');
          setUser(PUBLIC_OPERATOR_USER);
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
        return 'Authentication backend is unavailable.';
      }
      const res = await clientBundle.api.signInWithPassword(email.trim(), password);
      if (!res.ok) {
        return res.error.message;
      }
      const ctxRes = await clientBundle.api.getCurrentUserContext();
      if (ctxRes.ok) {
        setUser(ctxRes.data);
      } else {
        setUser({
          ...PUBLIC_OPERATOR_USER,
          email: email.trim(),
          fullName: email.trim().split('@')[0] || 'Command Officer',
        });
      }
      try {
        sessionStorage.removeItem(GUEST_SESSION_KEY);
      } catch {
        // ignore storage errors
      }
      setIsLiveSession(true);
      setStatus('authenticated');
      return null;
    },
    [clientBundle.api],
  );

  const enterTelemetrySession = useCallback(() => {
    try {
      sessionStorage.setItem(GUEST_SESSION_KEY, '1');
    } catch {
      // ignore storage errors
    }
    setUser(PUBLIC_OPERATOR_USER);
    setIsLiveSession(false);
    setStatus('authenticated');
  }, []);

  const requestPasswordReset = useCallback(
    async (email: string): Promise<{ ok: boolean; message: string }> => {
      if (!clientBundle.api) {
        return { ok: false, message: 'Password reset service is not configured.' };
      }
      const res = await clientBundle.api.requestPasswordReset(email.trim());
      if (res.ok) {
        return { ok: true, message: 'Password reset email sent if the officer account exists.' };
      }
      return { ok: false, message: res.error.message };
    },
    [clientBundle.api],
  );

  const signOut = useCallback(async () => {
    try {
      sessionStorage.removeItem(GUEST_SESSION_KEY);
    } catch {
      // ignore storage errors
    }
    if (clientBundle.api && isLiveSession) {
      await clientBundle.api.signOut();
    }
    setUser(PUBLIC_OPERATOR_USER);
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
        enterTelemetrySession,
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
