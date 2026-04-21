'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api, ApiError } from '@/lib/apiClient';
import type { User } from '@/types/domain';

const TOKEN_KEY = 'kuarasy.token';
const USER_KEY = 'kuarasy.user';

// Mock auth is ON by default while the backend isn't wired.
// Set NEXT_PUBLIC_MOCK_AUTH=false in .env.local to hit the real API.
const MOCK_AUTH = process.env.NEXT_PUBLIC_MOCK_AUTH !== 'false';

export const IS_MOCK_AUTH = MOCK_AUTH;

const TITLES = ['Cadet', 'Ensign', 'Lieutenant', 'Commander', 'Captain', 'Admiral'];

function mockUserFrom(seed: { username: string; email?: string; birthdate?: string }): User {
  const username = seed.username.trim() || 'pilot';
  const email = seed.email?.trim() || `${username}@kuarasy.void`;
  return {
    id: `mock-${username.toLowerCase()}`,
    username,
    email,
    avatar: 'pilot-orion',
    title: TITLES[Math.floor(Math.random() * 3)],
    points: 1_240,
    level: 4,
    credits: 3_500,
    birthdate: seed.birthdate,
  };
}

function mockToken(username: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `mock.${username}.${rand}`;
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  setUser: (user: User) => void;
}

export interface RegisterPayload {
  username: string;
  email: string;
  password: string;
  birthdate: string;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const storedToken = window.localStorage.getItem(TOKEN_KEY);
    const storedUser = window.localStorage.getItem(USER_KEY);
    if (storedToken) setToken(storedToken);
    if (storedUser) {
      try { setUserState(JSON.parse(storedUser) as User); } catch { /* ignore */ }
    }
    setLoading(false);
  }, []);

  const persist = useCallback((nextToken: string | null, nextUser: User | null) => {
    if (typeof window === 'undefined') return;
    if (nextToken) window.localStorage.setItem(TOKEN_KEY, nextToken);
    else window.localStorage.removeItem(TOKEN_KEY);
    if (nextUser) window.localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    else window.localStorage.removeItem(USER_KEY);
  }, []);

  const login = useCallback(async (identifier: string, password: string) => {
    if (MOCK_AUTH) {
      if (!identifier || !password) throw new Error('Credentials required.');
      const username = identifier.includes('@') ? identifier.split('@')[0] : identifier;
      const user = mockUserFrom({ username, email: identifier.includes('@') ? identifier : undefined });
      const t = mockToken(user.username);
      setToken(t);
      setUserState(user);
      persist(t, user);
      return;
    }
    const payload = { identifier, password };
    try {
      const res = await api.post<{ token: string; user: User }>('/auth/login', payload, { auth: false });
      setToken(res.token);
      setUserState(res.user);
      persist(res.token, res.user);
    } catch (err) {
      if (err instanceof ApiError) throw err;
      throw new Error('Unable to reach command relay. Check your connection.');
    }
  }, [persist]);

  const register = useCallback(async (data: RegisterPayload) => {
    if (MOCK_AUTH) {
      const user = mockUserFrom({
        username: data.username,
        email: data.email,
        birthdate: data.birthdate,
      });
      const t = mockToken(user.username);
      setToken(t);
      setUserState(user);
      persist(t, user);
      return;
    }
    try {
      const res = await api.post<{ token: string; user: User }>('/auth/register', data, { auth: false });
      setToken(res.token);
      setUserState(res.user);
      persist(res.token, res.user);
    } catch (err) {
      if (err instanceof ApiError) throw err;
      throw new Error('Unable to reach command relay. Check your connection.');
    }
  }, [persist]);

  const logout = useCallback(() => {
    setUserState(null);
    setToken(null);
    persist(null, null);
  }, [persist]);

  const refreshUser = useCallback(async () => {
    if (MOCK_AUTH) return;
    try {
      const me = await api.get<User>('/users/me');
      setUserState(me);
      persist(token, me);
    } catch {
      // silent — AuthContext is best-effort refresh
    }
  }, [persist, token]);

  const setUser = useCallback((next: User) => {
    setUserState(next);
    persist(token, next);
  }, [persist, token]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      loading,
      isAuthenticated: Boolean(token && user),
      login,
      register,
      logout,
      refreshUser,
      setUser,
    }),
    [user, token, loading, login, register, logout, refreshUser, setUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
