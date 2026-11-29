import * as SecureStore from 'expo-secure-store';
import { createContext, createElement, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';

/**
 * Curbside API (server/): Better Auth accounts, lead pages, leads inbox, AI strategist.
 * Accounts are optional: everything else in the app works on-device without one.
 */
export const API_BASE = (process.env.EXPO_PUBLIC_API_URL ?? process.env.EXPO_PUBLIC_AI_API_URL)?.replace(/\/$/, '');
export const apiEnabled = !!API_BASE;

const TOKEN_KEY = 'curbside.session';
let token: string | null = null;

const store = {
  async get() {
    if (Platform.OS === 'web') {
      try {
        return globalThis.localStorage?.getItem(TOKEN_KEY) ?? null;
      } catch {
        return null;
      }
    }
    return SecureStore.getItemAsync(TOKEN_KEY);
  },
  async set(v: string | null) {
    if (Platform.OS === 'web') {
      try {
        if (v) globalThis.localStorage?.setItem(TOKEN_KEY, v);
        else globalThis.localStorage?.removeItem(TOKEN_KEY);
      } catch {}
      return;
    }
    if (v) await SecureStore.setItemAsync(TOKEN_KEY, v);
    else await SecureStore.deleteItemAsync(TOKEN_KEY);
  },
};

async function setToken(v: string | null) {
  token = v;
  await store.set(v);
}
async function loadToken() {
  token = await store.get();
}

/** Current session token for other modules (AI calls add it when signed in). */
export const sessionToken = () => token;

export class ApiError extends Error {
  status: number;
  body: any;
  constructor(msg: string, status: number, body?: any) {
    super(msg);
    this.status = status;
    this.body = body;
  }
}

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown; raw?: boolean; timeoutMs?: number } = {}): Promise<T> {
  if (!API_BASE) throw new ApiError('Accounts are not set up in this build.', 0);
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 30_000);
  try {
    const res = await fetch(API_BASE + path, {
      method: opts.method ?? (opts.body ? 'POST' : 'GET'),
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      credentials: 'omit',
      signal: ctrl.signal,
    });
    const next = res.headers.get('set-auth-token');
    if (next) setToken(next);
    if (opts.raw) {
      if (!res.ok) throw new ApiError(`Request failed (${res.status})`, res.status);
      return (await res.text()) as T;
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(json.error || json.message || `Request failed (${res.status})`, res.status, json);
    return json as T;
  } catch (e: any) {
    if (e?.name === 'AbortError') throw new ApiError('The server took too long. Check your connection.', 0);
    if (e instanceof ApiError) throw e;
    throw new ApiError('Can’t reach Curbside. Check your connection.', 0);
  } finally {
    clearTimeout(t);
  }
}

// ---------- types ----------
export type User = { id: string; email: string; name: string };
export type Profile = {
  handle: string; name?: string; brokerage?: string; phone?: string; email?: string; license?: string; market?: string;
  color?: string; bio?: string; hasHeadshot?: boolean; url: string; links?: { title: string; url: string }[];
};
export type Question = { id: string; label: string; type?: 'text'; options?: string[] };
export type PageContent = {
  bullets: string[]; button: string; fields: string[]; questions: Question[]; thanks: string;
  guide: { h: string; items: string[] }[]; local: { name: string; note: string }[];
  listing?: { address: string; city: string; price: number; beds: number; baths: number; sqft: number; highlights: string[]; openHouse?: string };
};
export type LeadPage = {
  id: string; slug: string; kind: string; title: string; subtitle: string; content: PageContent; active: boolean;
  has_image: boolean; url: string | null; leads: number; views?: number; created_at: string;
};
export type LeadStatus = 'new' | 'contacted' | 'nurture' | 'client' | 'closed';
export type Lead = {
  id: string; page_id: string; name: string; email: string; phone: string; message: string; answers: Record<string, string>;
  status: LeadStatus; notes: string | null; created_at: string; page_title: string | null; page_kind: string | null;
};
export type Magnet = { kind: string; label: string; title: string; subtitle: string };

// ---------- auth context ----------
type AuthState = {
  ready: boolean;
  user: User | null;
  profile: Profile | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: (password: string) => Promise<void>;
  refresh: () => Promise<void>;
  setProfile: (p: Profile | null) => void;
};

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  const refresh = useCallback(async () => {
    if (!sessionToken()) {
      setUser(null);
      setProfile(null);
      return;
    }
    try {
      const me = await api<{ user: User; profile: Profile | null }>('/api/me');
      setUser(me.user);
      setProfile(me.profile);
    } catch (e: any) {
      if (e?.status === 401) {
        await setToken(null);
        setUser(null);
        setProfile(null);
      }
    }
  }, []);

  useEffect(() => {
    (async () => {
      await loadToken();
      if (API_BASE) await refresh();
      setReady(true);
    })();
  }, [refresh]);

  const finish = async (r: { token?: string }) => {
    if (!sessionToken() && r.token) await setToken(r.token);
    await refresh();
  };

  const value: AuthState = {
    ready,
    user,
    profile,
    setProfile,
    refresh,
    signIn: async (email, password) => finish(await api('/api/auth/sign-in/email', { body: { email: email.trim(), password } })),
    signUp: async (name, email, password) => finish(await api('/api/auth/sign-up/email', { body: { name: name.trim(), email: email.trim(), password } })),
    signOut: async () => {
      await api('/api/auth/sign-out', { body: {} }).catch(() => {});
      await setToken(null);
      setUser(null);
      setProfile(null);
    },
    deleteAccount: async (password) => {
      await api('/api/auth/delete-user', { body: { password } });
      await setToken(null);
      setUser(null);
      setProfile(null);
    },
  };
  return createElement(Ctx.Provider, { value }, children);
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}

/** Suggested link name from the agent's name. */
export const handleFrom = (name: string) =>
  (name || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'agent';
