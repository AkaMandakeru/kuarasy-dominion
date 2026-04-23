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
import { usePathname, useRouter } from 'next/navigation';
import { api, ApiError, UNAUTHORIZED_EVENT } from '@/lib/apiClient';
import type { User } from '@/types/domain';

/** Pages where a 401 should NOT force a redirect — user is either
 * already there (login/register) or it's the public landing. */
const PUBLIC_PATHS = new Set(['/', '/login', '/register']);

const TOKEN_KEY = 'kuarasy.token';
const USER_KEY = 'kuarasy.user';
const AVATAR_KEY_PREFIX = 'kuarasy.avatar.';

// Mock auth is opt-in via NEXT_PUBLIC_MOCK_AUTH=true.
// Default: off (we hit the real backend).
const MOCK_AUTH = process.env.NEXT_PUBLIC_MOCK_AUTH === 'true';

export const IS_MOCK_AUTH = MOCK_AUTH;

interface TokenResponse {
  access_token: string;
  token_type: string;
}

/** Shape returned by the backend /auth/me and /auth/register endpoints. */
interface UserRead {
  id: string;
  username: string;
  email: string;
  level: number;
  title: string;
  money: number;
  points: number;
}

function toUser(read: UserRead, extras: Partial<Pick<User, 'avatar' | 'birthdate'>> = {}): User {
  return {
    id: read.id,
    username: read.username,
    email: read.email,
    level: read.level,
    title: read.title,
    money: read.money,
    points: read.points,
    ...extras,
  };
}

function readLocalAvatar(userId: string): string | undefined {
  if (typeof window === 'undefined') return undefined;
  return window.localStorage.getItem(AVATAR_KEY_PREFIX + userId) ?? undefined;
}

export function writeLocalAvatar(userId: string, avatar: string) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(AVATAR_KEY_PREFIX + userId, avatar);
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (username: string, password: string) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  setUser: (user: User) => void;
}

export interface RegisterPayload {
  username: string;
  email: string;
  password: string;
  /** Collected for the profile but not sent to the API yet. */
  birthdate?: string;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/* ------------------------------------------------------------------
   Mock helpers (only used when NEXT_PUBLIC_MOCK_AUTH=true)
   ------------------------------------------------------------------ */
const MOCK_TITLES = ['Cadet', 'Ensign', 'Lieutenant'];

function mockUserFrom(seed: { username: string; email?: string; birthdate?: string }): User {
  const username = seed.username.trim() || 'pilot';
  const email = seed.email?.trim() || `${username}@kuarasy.void`;
  return {
    id: `mock-${username.toLowerCase()}`,
    username,
    email,
    avatar: 'pilot-orion',
    title: MOCK_TITLES[Math.floor(Math.random() * MOCK_TITLES.length)],
    points: 1240,
    level: 4,
    money: 3500,
    birthdate: seed.birthdate,
  };
}

function mockToken(username: string): string {
  return `mock.${username}.${Math.random().toString(36).slice(2, 10)}`;
}

/* ------------------------------------------------------------------ */

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const storedToken = window.localStorage.getItem(TOKEN_KEY);
    const storedUser = window.localStorage.getItem(USER_KEY);
    if (storedToken) setToken(storedToken);
    if (storedUser) {
      try {
        setUserState(JSON.parse(storedUser) as User);
      } catch {
        /* ignore corrupt cache */
      }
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

  const hydrateFromToken = useCallback(
    async (nextToken: string, extras: Partial<Pick<User, 'avatar' | 'birthdate'>> = {}) => {
      // apiClient reads the token from localStorage, so persist first.
      window.localStorage.setItem(TOKEN_KEY, nextToken);
      const me = await api.get<UserRead>('/auth/me');
      const avatar = extras.avatar ?? readLocalAvatar(me.id);
      const hydrated = toUser(me, { ...extras, avatar });
      setToken(nextToken);
      setUserState(hydrated);
      persist(nextToken, hydrated);
    },
    [persist],
  );

  const login = useCallback(
    async (username: string, password: string) => {
      if (MOCK_AUTH) {
        const u = mockUserFrom({ username });
        const t = mockToken(u.username);
        setToken(t);
        setUserState(u);
        persist(t, u);
        return;
      }
      try {
        const res = await api.post<TokenResponse>(
          '/auth/login',
          { username, password },
          { auth: false },
        );
        await hydrateFromToken(res.access_token);
      } catch (err) {
        if (err instanceof ApiError) {
          throw new Error(err.status === 401 ? 'Invalid credentials.' : err.message);
        }
        throw new Error('Unable to reach command relay. Check your connection.');
      }
    },
    [persist, hydrateFromToken],
  );

  const register = useCallback(
    async (data: RegisterPayload) => {
      if (MOCK_AUTH) {
        const u = mockUserFrom(data);
        const t = mockToken(u.username);
        setToken(t);
        setUserState(u);
        persist(t, u);
        return;
      }
      try {
        await api.post<UserRead>(
          '/auth/register',
          { username: data.username, email: data.email, password: data.password },
          { auth: false },
        );
        // Register returns no token — log in to retrieve one.
        const tokenRes = await api.post<TokenResponse>(
          '/auth/login',
          { username: data.username, password: data.password },
          { auth: false },
        );
        await hydrateFromToken(tokenRes.access_token, { birthdate: data.birthdate });
      } catch (err) {
        if (err instanceof ApiError) {
          const msg =
            err.status === 409 || err.status === 400
              ? 'Username or email already registered.'
              : err.message;
          throw new Error(msg);
        }
        throw new Error('Unable to reach command relay. Check your connection.');
      }
    },
    [persist, hydrateFromToken],
  );

  const logout = useCallback(() => {
    setUserState(null);
    setToken(null);
    persist(null, null);
  }, [persist]);

  const refreshUser = useCallback(async () => {
    if (MOCK_AUTH || !token) return;
    try {
      const me = await api.get<UserRead>('/auth/me');
      const avatar = readLocalAvatar(me.id) ?? user?.avatar;
      const hydrated = toUser(me, { avatar, birthdate: user?.birthdate });
      setUserState(hydrated);
      persist(token, hydrated);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        // Token rejected — force re-login.
        setUserState(null);
        setToken(null);
        persist(null, null);
      }
    }
  }, [persist, token, user?.avatar, user?.birthdate]);

  const setUser = useCallback(
    (next: User) => {
      setUserState(next);
      persist(token, next);
      if (next.avatar) writeLocalAvatar(next.id, next.avatar);
    },
    [persist, token],
  );

  // On first load with a stored token, refresh /auth/me to catch
  // server-side changes (level-ups, renamed titles, etc.) and detect
  // expired tokens early.
  useEffect(() => {
    if (!loading && token && !MOCK_AUTH) {
      refreshUser();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, token]);

  // Global 401 handler: any authenticated request that comes back
  // unauthorized logs the user out and sends them to /login (unless
  // they're already on a public route).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handler = () => {
      logout();
      if (!PUBLIC_PATHS.has(pathname ?? '')) {
        router.replace('/login');
      }
    };
    window.addEventListener(UNAUTHORIZED_EVENT, handler);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, handler);
  }, [logout, router, pathname]);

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
