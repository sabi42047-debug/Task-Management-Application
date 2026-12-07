import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { ApiTraceEntry, User } from '../types.ts';

interface AuthResult {
  token: string;
  user: User;
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  traces: ApiTraceEntry[];
  login: (email: string, password: string) => Promise<void>;
  register: (input: {
    name: string;
    email: string;
    password: string;
    title: string;
  }) => Promise<void>;
  logout: () => void;
  updateCurrentUser: (user: User) => void;
  apiFetch: <T>(path: string, options?: RequestInit) => Promise<T>;
  recordTrace: (entry: Omit<ApiTraceEntry, 'id' | 'timestamp'>) => void;
  clearTraces: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [traces, setTraces] = useState<ApiTraceEntry[]>([]);

  const recordTrace = useCallback((entry: Omit<ApiTraceEntry, 'id' | 'timestamp'>) => {
    setTraces((prev) =>
      [
        {
          ...entry,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          timestamp: new Date().toISOString(),
        },
        ...prev,
      ].slice(0, 60),
    );
  }, []);

  const clearTraces = useCallback(() => {
    setTraces([]);
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  const apiFetch = useCallback(
    async <T,>(path: string, options: RequestInit = {}): Promise<T> => {
      const started = performance.now();
      const method = (options.method ?? 'GET').toUpperCase();
      const headers = new Headers(options.headers);
      if (options.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }

      const response = await fetch(path, {
        ...options,
        headers,
      });

      const durationMs = Math.round(performance.now() - started);
      const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;

      recordTrace({
        kind: 'http',
        method,
        path,
        status: response.status,
        durationMs,
        summary: response.ok
          ? `${method} ${path} succeeded`
          : typeof data.error === 'string'
            ? data.error
            : `HTTP ${response.status}`,
      });

      if (!response.ok) {
        if (response.status === 401 && token) {
          setToken(null);
          setUser(null);
        }
        const message =
          typeof data.error === 'string' ? data.error : `Request failed (${response.status})`;
        throw new ApiError(message, response.status);
      }

      return data as T;
    },
    [token, recordTrace],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const result = await apiFetch<AuthResult>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setToken(result.token);
      setUser(result.user);
    },
    [apiFetch],
  );

  const register = useCallback(
    async (input: { name: string; email: string; password: string; title: string }) => {
      const result = await apiFetch<AuthResult>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      setToken(result.token);
      setUser(result.user);
    },
    [apiFetch],
  );

  const updateCurrentUser = useCallback((updated: User) => {
    setUser((prev) => (prev && prev.id === updated.id ? { ...prev, ...updated } : prev));
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      traces,
      login,
      register,
      logout,
      updateCurrentUser,
      apiFetch,
      recordTrace,
      clearTraces,
    }),
    [user, token, traces, login, register, logout, updateCurrentUser, apiFetch, recordTrace, clearTraces],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
