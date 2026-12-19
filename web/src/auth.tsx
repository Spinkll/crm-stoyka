import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { api, Business, Staff, token } from './lib';

export interface SetupStatus {
  /** В системе ещё нет ни одного заведения — открыть мастер настройки */
  needsSetup: boolean;
  /** Можно ли регистрировать новые заведения */
  allowSignup: boolean;
}

interface AuthState {
  setup: SetupStatus | null;
  refreshSetup: () => Promise<void>;
  user: Staff | null;
  business: Business | null;
  loading: boolean;
  isManager: boolean;
  signIn: (data: { token: string; user: Staff; business: Business }) => void;
  signOut: () => void;
  setBusiness: (b: Business) => void;
}

const Ctx = createContext<AuthState>(null as any);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Staff | null>(null);
  const [business, setBusiness] = useState<Business | null>(null);
  const [loading, setLoading] = useState(!!token.get());
  const [setup, setSetup] = useState<SetupStatus | null>(null);

  const refreshSetup = useCallback(async () => {
    setSetup(await api<SetupStatus>('/setup/status').catch(() => ({ needsSetup: false, allowSignup: false })));
  }, []);
  useEffect(() => {
    refreshSetup();
  }, [refreshSetup]);

  useEffect(() => {
    if (!token.get()) return;
    api<{ user: Staff; business: Business }>('/auth/me')
      .then((r) => {
        setUser(r.user);
        setBusiness(r.business);
      })
      .catch(() => token.clear())
      .finally(() => setLoading(false));
  }, []);

  const signIn = useCallback((data: { token: string; user: Staff; business: Business }) => {
    token.set(data.token);
    setUser(data.user);
    setBusiness(data.business);
  }, []);

  const signOut = useCallback(() => {
    token.clear();
    setUser(null);
    setBusiness(null);
  }, []);

  const isManager = user?.role === 'owner' || user?.role === 'admin';
  return (
    <Ctx.Provider value={{ user, business, loading: loading || !setup, isManager, signIn, signOut, setBusiness, setup, refreshSetup }}>{children}</Ctx.Provider>
  );
}

export const useAuth = () => useContext(Ctx);
