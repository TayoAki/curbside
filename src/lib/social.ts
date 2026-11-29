import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { api } from './api';

export type SocialAccount = { id: string; network: string; username: string | null; nickname: string | null; active: boolean };
export type SocialPost = {
  id: string; kind: 'feed' | 'carousel' | 'reel' | 'story'; caption: string; accounts: string[]; scheduled_at: string | null;
  status: 'scheduled' | 'publishing' | 'published' | 'error' | 'cancelled'; results: { network: string; platformPostUrl?: string; username?: string }[] | null; error: string | null; created_at: string; source: string | null;
};
export type DmRule = { id: string; account_id: string | null; keywords: string[]; message: string; page_id: string | null; post_id: string | null; active: boolean; sends: number; created_at: string };
export type DmLog = { comment_id: string; author: string | null; text: string; status: 'sending' | 'sent' | 'failed' | 'skipped'; error: string | null; created_at: string; rule_id: string };

export const NETWORK_LABEL: Record<string, string> = { instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', linkedin: 'LinkedIn', threads: 'Threads', youtube: 'YouTube' };

export async function connectNetwork(network: string, back: 'social' | 'insights' = 'social'): Promise<boolean> {
  const ret = Platform.OS === 'web' ? `${window.location.origin}/${back}` : `curbside://${back}`;
  const { url } = await api<{ url: string }>('/api/social/connect', { body: { network, ret } });
  if (Platform.OS === 'web') {
    window.location.href = url;
    return false;
  }
  const r = await WebBrowser.openAuthSessionAsync(url, `curbside://${back}`);
  return r.type === 'success';
}

/** Media waiting to be posted (too big for route params). */
let draft: { images?: string[]; aiGenerated?: boolean; caption?: string; source?: string } | null = null;
export const setPublishDraft = (d: typeof draft) => {
  draft = d;
};
export const takePublishDraft = () => draft;

export type PublishBody = {
  accountIds: string[]; kind: SocialPost['kind']; caption: string; scheduledAt?: string; reelId?: string; media?: { dataUrl: string }[];
  firstComment?: string; aiGenerated?: boolean; source?: string; dm?: { keywords: string[]; message: string; pageId?: string };
};
export const publish = (b: PublishBody) => api<{ post: SocialPost }>('/api/social/posts', { body: b, timeoutMs: 180_000 });

/** Exported images are data URLs on web and files on the phone; posting needs the bytes. */
export async function toDataUrl(uri: string): Promise<string> {
  if (uri.startsWith('data:')) return uri;
  const { File } = await import('expo-file-system');
  return `data:image/jpeg;base64,${await new File(uri).base64()}`;
}
