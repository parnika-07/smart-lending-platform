import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { tokenStore } from '../services/apiClient';
import { authService, type RegisterPayload } from '../services/authService';
import type { IdentityVerificationDto, UserProfile } from '../types/borrower';

interface AuthContextValue {
  user: UserProfile | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  verifyDemoIdentity: (method: string, credentialRef: string) => Promise<IdentityVerificationDto>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(tokenStore.getAccessToken()));

  const refreshUser = useCallback(async () => {
    const token = tokenStore.getAccessToken();
    if (!token) {
      setUser(null);
      return;
    }
    try {
      const profile = await authService.getMe();
      setUser(profile);
    } catch {
      tokenStore.clear();
      setUser(null);
    }
  }, []);

  useEffect(() => {
    if (!tokenStore.getAccessToken()) return;
    let active = true;
    authService
      .getMe()
      .then((profile) => {
        if (active) setUser(profile);
      })
      .catch(() => {
        tokenStore.clear();
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const session = await authService.login(email, password);
    setUser(session.user);
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    const session = await authService.register(payload);
    setUser(session.user);
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
  }, []);

  const verifyDemoIdentity = useCallback(
    async (method: string, credentialRef: string) => {
      const result = await authService.verifyDemoIdentity(method, credentialRef);
      await refreshUser();
      return result;
    },
    [refreshUser]
  );

  return (
    <AuthContext.Provider
      value={{ user, isLoading, login, register, logout, refreshUser, verifyDemoIdentity }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
