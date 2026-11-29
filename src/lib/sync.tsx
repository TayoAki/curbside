// Cloud sync: keeps each signed-in user's workspace (brand kit, listings, posts, designs, reels) in
// their Curbside account, so the same work is on the web and every phone they sign in on.
// The device keeps a local copy for speed and offline use. Photos and videos are uploaded to the
// account's storage and the workspace points at them by URL.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { api, apiEnabled, ApiError, useAuth } from './api';
import { photoSource } from './files';
import { normalizeData, useStore, wipeLocalData, writeLocalData } from './store';
import type { AppData } from './types';

const META_KEY = 'curbside:sync:v1';
type Meta = { owner: string | null; rev: number; hash: string };
type ServerState = { data: AppData | null; rev: number; unchanged?: boolean };
export type SyncStatus = 'off' | 'loading' | 'saving' | 'synced' | 'offline';

// ---------- helpers ----------
const hash = (d: AppData) => {
  const s = JSON.stringify(d);
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return `${s.length}:${h >>> 0}`;
};
const hasContent = (d: AppData) => d.onboarded || d.listings.length > 0 || (d.designs?.length ?? 0) > 0 || (d.reels?.length ?? 0) > 0;

const LOCAL = /^(file:|content:|ph:|blob:|data:(image|video|audio)\/)/;
const isLocal = (s: string) => LOCAL.test(s);

/** Every local photo/video reference in the workspace (values and object keys, e.g. listing.edits). */
function collectLocal(v: unknown, out = new Set<string>()): Set<string> {
  if (typeof v === 'string') {
    if (isLocal(v)) out.add(v);
  } else if (Array.isArray(v)) v.forEach((x) => collectLocal(x, out));
  else if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v)) {
      if (isLocal(k)) out.add(k);
      collectLocal(x, out);
    }
  }
  return out;
}

function rewrite<T>(v: T, map: Map<string, string>): T {
  if (typeof v === 'string') return (map.get(v) ?? v) as T;
  if (Array.isArray(v)) return v.map((x) => rewrite(x, map)) as T;
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [map.get(k) ?? k, rewrite(x, map)])) as T;
  return v;
}

const EXT_MIME: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', mp4: 'video/mp4', mov: 'video/quicktime', m4v: 'video/mp4', mp3: 'audio/mpeg', m4a: 'audio/mp4' };

async function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });
}

/** Turns a local reference into a data URL the server accepts. Photos are resized to 2048px JPEG. */
async function toUpload(uri: string): Promise<string | null> {
  if (uri.startsWith('data:')) {
    if (uri.length < 12_000_000 || !uri.startsWith('data:image/')) return uri;
  }
  const ext = (uri.split('?')[0].split('.').pop() || '').toLowerCase();
  const mime = uri.startsWith('data:') ? uri.slice(5, uri.indexOf(';')) : EXT_MIME[ext] || 'image/jpeg';
  if (mime.startsWith('image/') && mime !== 'image/heic') {
    const { photoDataUrl } = await import('./render');
    const out = await photoDataUrl(photoSource(uri), 2048, 88).catch(() => null);
    if (out) return out;
  }
  if (Platform.OS === 'web') {
    const b = await (await fetch(uri)).blob();
    return blobToDataUrl(b.type ? b : new Blob([b], { type: mime }));
  }
  const { File } = await import('expo-file-system');
  const f = new File(uri);
  if (!f.exists) return null;
  return `data:${mime};base64,${await f.base64()}`;
}

/** Joins two workspaces item by item. Items edited on both sides keep the newer one (or `prefer`'s). */
function merge(server: AppData, local: AppData, prefer: 'server' | 'local'): AppData {
  const join = <T extends { id: string; updatedAt?: string }>(a: T[] = [], b: T[] = []) => {
    const m = new Map(a.map((x) => [x.id, x]));
    for (const x of b) {
      const y = m.get(x.id);
      if (!y || prefer === 'local' || (x.updatedAt && y.updatedAt && x.updatedAt > y.updatedAt)) m.set(x.id, x);
    }
    return [...m.values()];
  };
  const brandFrom = prefer === 'local' || !server.onboarded ? local : server;
  return normalizeData({
    ...server,
    onboarded: server.onboarded || local.onboarded,
    aiConsent: server.aiConsent || local.aiConsent,
    brand: { ...server.brand, ...brandFrom.brand },
    listings: join(server.listings, local.listings),
    posts: join(server.posts as any, local.posts as any) as any,
    designs: join(server.designs, local.designs as any) as any,
    reels: join(server.reels as any, local.reels as any) as any,
  });
}

const loadMeta = async (): Promise<Meta> => {
  try {
    return { owner: null, rev: 0, hash: '', ...JSON.parse((await AsyncStorage.getItem(META_KEY)) || '{}') };
  } catch {
    return { owner: null, rev: 0, hash: '' };
  }
};
const saveMeta = (m: Meta) => AsyncStorage.setItem(META_KEY, JSON.stringify(m)).catch(() => {});

// ---------- provider ----------
type Sync = { status: SyncStatus; ready: boolean; syncNow: () => void; flush: () => Promise<void> };
const Ctx = createContext<Sync>({ status: 'off', ready: true, syncNow: () => {}, flush: async () => {} });
export const useCloud = () => useContext(Ctx);

export function CloudSync({ children }: { children: ReactNode }) {
  const { ready: authReady, user } = useAuth();
  const { ready, data, replaceData } = useStore();
  const [status, setStatus] = useState<SyncStatus>('off');
  const [synced, setSynced] = useState<string | null>(null); // user id whose workspace is loaded
  const meta = useRef<Meta>({ owner: null, rev: 0, hash: '' });
  const latest = useRef(data);
  const busy = useRef(false);
  const again = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pushRef = useRef<() => Promise<void>>(async () => {});
  const uid = user?.id ?? null;

  useEffect(() => {
    latest.current = data;
  }, [data]);

  const apply = useCallback(
    (d: AppData, rev: number) => {
      const n = normalizeData(d);
      latest.current = n;
      meta.current = { owner: meta.current.owner, rev, hash: hash(n) };
      writeLocalData(n);
      replaceData(n);
      saveMeta(meta.current);
    },
    [replaceData],
  );

  const push = useCallback(async () => {
    if (!meta.current.owner) return;
    if (busy.current) {
      again.current = true;
      return;
    }
    busy.current = true;
    setStatus('saving');
    try {
      let d = latest.current;
      const locals = [...collectLocal(d)];
      if (locals.length) {
        const map = new Map<string, string>();
        for (const uri of locals) {
          try {
            const body = await toUpload(uri);
            if (body) map.set(uri, (await api<{ url: string }>('/api/files', { body: { dataUrl: body }, timeoutMs: 180_000 })).url);
          } catch (e) {
            console.warn('upload failed', (e as Error).message);
          }
        }
        if (map.size) {
          // Re-read: the user may have kept editing while photos uploaded.
          d = normalizeData(rewrite(latest.current, map));
          latest.current = d;
          replaceData(d);
        }
      }
      let r: { rev: number };
      try {
        r = await api<{ rev: number }>('/api/state', { method: 'PUT', body: { data: d, baseRev: meta.current.rev }, timeoutMs: 60_000 });
      } catch (e) {
        if (!(e instanceof ApiError) || e.status !== 409 || !e.body?.data) throw e;
        // Another device saved first: combine both, keeping this device's edits.
        d = merge(e.body.data, d, 'local');
        latest.current = d;
        replaceData(d);
        r = await api<{ rev: number }>('/api/state', { method: 'PUT', body: { data: d, baseRev: e.body.rev }, timeoutMs: 60_000 });
      }
      meta.current = { ...meta.current, rev: r.rev, hash: hash(d) };
      saveMeta(meta.current);
      setStatus('synced');
    } catch {
      setStatus('offline');
    } finally {
      busy.current = false;
      if (again.current) {
        again.current = false;
        timer.current = setTimeout(() => pushRef.current(), 800);
      }
    }
  }, [replaceData]);

  useEffect(() => {
    pushRef.current = push;
  }, [push]);

  const schedule = useCallback((ms: number) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => pushRef.current(), ms);
  }, []);

  // Sign-in, sign-out and app start.
  useEffect(() => {
    if (!apiEnabled || !authReady || !ready) return;
    let live = true;
    const run = async () => {
      const m = await loadMeta();
      if (!uid) {
        // Signed out: this device no longer holds anyone's workspace.
        if (m.owner) {
          await wipeLocalData();
          replaceData(null);
          meta.current = { owner: null, rev: 0, hash: '' };
          await saveMeta(meta.current);
        }
        if (live) {
          setSynced(null);
          setStatus('off');
        }
        return;
      }
      setStatus('loading');
      try {
        const server = await api<ServerState>('/api/state');
        if (!live) return;
        const local = normalizeData(latest.current);
        const dirty = hash(local) !== m.hash;
        meta.current = { owner: uid, rev: server.rev, hash: m.owner === uid ? m.hash : '' };
        let pushNow = false;
        if (m.owner && m.owner !== uid) apply(server.data ?? normalizeData(null), server.rev); // another person's workspace was here
        else if (!server.data) pushNow = hasContent(local); // new account: upload what's on this device
        else if (m.owner === uid) {
          if (server.rev > m.rev) {
            if (dirty) {
              apply(merge(server.data, local, 'local'), server.rev);
              pushNow = true;
            } else apply(server.data, server.rev);
          } else pushNow = dirty;
        } else if (hasContent(local)) {
          // Work started before signing in joins the account.
          apply(merge(server.data, local, 'server'), server.rev);
          pushNow = true;
        } else apply(server.data, server.rev);
        await saveMeta(meta.current);
        setSynced(uid);
        setStatus('synced');
        if (pushNow) schedule(0);
      } catch {
        if (!live) return;
        // Offline: keep working on this device's copy only if it's this user's.
        if (m.owner === uid) {
          meta.current = m;
          setSynced(uid);
        } else if (m.owner) {
          await wipeLocalData();
          replaceData(null); // never show one person's workspace to another
          meta.current = { owner: null, rev: 0, hash: '' };
          await saveMeta(meta.current);
        }
        setStatus('offline');
      }
    };
    run();
    return () => {
      live = false;
    };
  }, [authReady, ready, uid, apply, replaceData, schedule]);

  // Save shortly after each change.
  useEffect(() => {
    if (!synced || synced !== meta.current.owner) return;
    if (hash(normalizeData(data)) === meta.current.hash) return;
    schedule(1500);
  }, [data, synced, schedule]);

  // Pick up changes from other devices: on focus and every minute.
  const pull = useCallback(async () => {
    if (!synced || busy.current) return;
    try {
      const r = await api<ServerState>(`/api/state?rev=${meta.current.rev}`);
      if (r.unchanged || !r.data || r.rev <= meta.current.rev) return;
      if (hash(normalizeData(latest.current)) === meta.current.hash) apply(r.data, r.rev);
      else schedule(0); // local edits too: the save will merge
      setStatus('synced');
    } catch {
      setStatus('offline');
    }
  }, [synced, apply, schedule]);

  useEffect(() => {
    if (!synced) return;
    const iv = setInterval(pull, 60_000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && pull());
    const vis = () => Platform.OS === 'web' && document.visibilityState === 'visible' && pull();
    if (Platform.OS === 'web') document.addEventListener('visibilitychange', vis);
    return () => {
      clearInterval(iv);
      sub.remove();
      if (Platform.OS === 'web') document.removeEventListener('visibilitychange', vis);
    };
  }, [synced, pull]);

  const value: Sync = { status, ready: !apiEnabled || !uid || synced === uid || status === 'offline', syncNow: () => schedule(0), flush: push };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
