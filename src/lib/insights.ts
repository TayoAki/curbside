import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { api, useAuth } from './api';
import { connectNetwork } from './social';
import type { AppData } from './types';

export type Row = { key: string; label: string; posts: number; medianReach: number | null; medianViews: number | null; savesPer1k: number | null; sharesPer1k: number | null };
export type IgPost = {
  id: string; caption: string; format: string; formula: string; permalink: string; thumbnail: string | null; postedAt: string;
  reach: number | null; views: number | null; saved: number | null; shares: number | null; likes: number | null; comments: number | null; made: boolean;
};
export type Insights =
  | { connected: false; available: boolean; via?: 'outstand' | 'instagram' }
  | {
      connected: true; available: boolean; syncing?: boolean; via?: 'outstand' | 'instagram';
      account: { username: string; followers: number | null; picture: string | null; followersDelta30: number | null; lastSync: string | null; error: string | null };
      totals: { reach: number | null; reachPrev: number | null; views: number | null; viewsPrev: number | null; linkTaps: number | null; linkTapsPrev: number | null; engaged: number | null; engagedPrev: number | null };
      byFormat: Row[]; byFormula: Row[]; byDay: Row[]; made: Row[]; top: IgPost[]; recent: IgPost[]; insights: string[];
    };

let cache: Insights | null = null;

export function useInsights() {
  const { user } = useAuth();
  const [data, setData] = useState<Insights | null>(user ? cache : null);
  const [error, setError] = useState('');
  const reload = useCallback(async () => {
    if (!user) return;
    try {
      cache = await api<Insights>('/api/insights');
      setData(cache);
      setError('');
    } catch (e: any) {
      setError(e.message);
    }
  }, [user]);
  useEffect(() => {
    if (!user) return;
    let live = true;
    api<Insights>('/api/insights')
      .then((d) => {
        cache = d;
        if (live) setData(d);
      })
      .catch((e) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [user]);
  return { data: user ? data : null, error, reload, setData: (d: Insights) => { cache = d; setData(d); } };
}

/** Captions of posts made in Curbside, so synced Instagram posts can be matched back to their template. */
const madeCaptions = (data: AppData) => [
  ...(data.designs ?? []).map((d) => ({ templateId: d.templateId ?? 'design', text: d.caption })),
  ...data.posts.map((p) => ({ templateId: p.template || p.kind, text: p.caption })),
].filter((m) => m.text && m.text.length > 20).slice(0, 200);

export const syncNow = async (data: AppData) => {
  cache = await api<Insights>('/api/instagram/sync', { body: { made: madeCaptions(data) }, timeoutMs: 120_000 });
  return cache;
};

/** Connects Instagram for insights: through Outstand (same account used for posting) or Meta directly. */
export async function connectInstagram(via: 'outstand' | 'instagram' = 'instagram'): Promise<'connected' | 'cancelled'> {
  if (via === 'outstand') return (await connectNetwork('instagram', 'insights')) ? 'connected' : 'cancelled';
  const ret = Platform.OS === 'web' ? `${window.location.origin}/insights` : 'curbside://instagram';
  const { url } = await api<{ url: string }>(`/api/instagram/connect?ret=${encodeURIComponent(ret)}`);
  if (Platform.OS === 'web') {
    window.location.href = url;
    return 'cancelled';
  }
  const r = await WebBrowser.openAuthSessionAsync(url, 'curbside://instagram');
  return r.type === 'success' && r.url.includes('instagram=connected') ? 'connected' : 'cancelled';
}

export const disconnectInstagram = async () => {
  await api('/api/instagram', { method: 'DELETE' });
  cache = { connected: false, available: true };
};

export const compact = (n: number | null | undefined) =>
  n == null ? '–' : n >= 10000 ? `${Math.round(n / 1000)}K` : n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K` : n.toLocaleString('en-US');
export const change = (a: number | null, b: number | null) => (a == null || !b ? null : Math.round(((a - b) / b) * 100));
