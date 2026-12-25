import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getPublicSupabaseConfig } from '@trinetra/configuration';
import {
  createTrinetraSupabaseClient,
  TrinetraApiClient,
  type AuthenticatedUserContext,
} from '@trinetra/api-client';

export type AuthStatus = 'loading' | 'authenticated';

const LOCAL_OPERATOR_USER: AuthenticatedUserContext = {
  userId: '00000000-0000-4000-8000-000000000001',
  email: null,
  fullName: 'TriNetra Command Operator',
  roles: ['command_operator'],
  primaryRole: 'command_operator',
};

interface AuthContextValue {
  status: AuthStatus;
  user: AuthenticatedUserContext;
  apiClient: TrinetraApiClient | null;
  isLiveSession: boolean;
  authError: string | null;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthenticatedUserContext>(LOCAL_OPERATOR_USER);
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
        }
      } catch {
        // Stay in direct local operator mode without blocking entry
      }
    };

    void loadSession();

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === 'SIGNED_OUT' || !session) {
        setUser(LOCAL_OPERATOR_USER);
        setIsLiveSession(false);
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

  const signOut = async () => {
    if (clientBundle.api && isLiveSession) {
      await clientBundle.api.signOut();
    }
    setUser(LOCAL_OPERATOR_USER);
    setIsLiveSession(false);
  };

  return (
    <AuthContext.Provider
      value={{
        status: 'authenticated',
        user,
        apiClient: clientBundle.api,
        isLiveSession,
        authError,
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
