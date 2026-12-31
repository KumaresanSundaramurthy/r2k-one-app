import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  clearToken,
  getSession,
  loadToken,
  saveToken,
  setOnUnauthorized,
  slideSession,
  type Session,
} from './api';
import { clearModuleAccessCache } from './useModuleAccess';

type AuthState = {
  ready: boolean;
  session: Session | null;
  /** Store a session JWT obtained from the login flow and load its context. */
  establish: (token: string) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);

  /*
   * Startup: a saved token is only a CLAIM — the server decides.
   *   valid session   -> straight into the app (mobile sessions last days)
   *   revoked/expired -> token dropped, login screen shown
   * Then slide: silently renew the window so active devices never get logged out.
   */
  useEffect(() => {
    (async () => {
      const token = await loadToken();
      if (token) {
        try {
          const s = await getSession();
          setSession(s);
          const slid = await slideSession();       // fresh JWT + TTL reset (best effort)
          if (slid) await saveToken(slid.token);
        } catch {
          await clearToken();
        }
      }
      setReady(true);
    })();
  }, []);

  /* Any 401 from the API drops us back to the login screen. */
  useEffect(() => {
    setOnUnauthorized(() => {
      clearToken().catch(() => {});
      setSession(null);
    });
  }, []);

  const establish = useCallback(async (token: string) => {
    clearModuleAccessCache();
    await saveToken(token);
    const s = await getSession();
    setSession(s);
  }, []);

  const signOut = useCallback(async () => {
    clearModuleAccessCache();
    await clearToken();
    setSession(null);
  }, []);

  const refresh = useCallback(async () => {
    try {
      setSession(await getSession());
    } catch { /* keep current state */ }
  }, []);

  const value = useMemo(() => ({ ready, session, establish, signOut, refresh }), [ready, session, establish, signOut, refresh]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
