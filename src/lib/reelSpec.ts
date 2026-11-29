import { Directory, File, Paths } from 'expo-file-system';
import { Asset, requestPermissionsAsync } from 'expo-media-library/next';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { buildReelHtml, LOOKS, ReelSpec } from '../../shared/reel-runtime.js';

import { api } from './api';

import { photoSource } from './files';
import type { Reel } from './reels';
import { photoDataUrl } from './render';
import type { Brand } from './types';

const cache = new Map<string, string>();

/** A photo as a JPEG data URL sized for 1080x1920 video (cached, so editing stays fast). */
export async function reelPhoto(uri?: string, width = 1080): Promise<string | undefined> {
  if (!uri) return undefined;
  const key = `${uri}@${width}`;
  if (cache.has(key)) return cache.get(key);
  const url = await photoDataUrl(photoSource(uri), width, 82).catch(() => null);
  if (url) cache.set(key, url);
  return url ?? undefined;
}

export async function buildSpec(reel: Reel, brand: Brand, opts: { width?: number } = {}): Promise<ReelSpec> {
  const w = opts.width ?? 1080;
  const scenes = await Promise.all(
    reel.scenes.map(async (s) => ({ ...s, photo: await reelPhoto(s.photo, w), photo2: await reelPhoto(s.photo2, w) })),
  );
  return {
    look: { ...LOOKS[reel.look], id: reel.look },
    accent: reel.accent,
    brand: {
      name: brand.name, brokerage: brand.brokerage, license: brand.license, phone: brand.phone, email: brand.email,
      headshot: brand.headshot ? await reelPhoto(brand.headshot, 480) : undefined,
    },
    scenes,
  };
}

export const previewHtml = (spec: ReelSpec, paused = false) =>
  buildReelHtml(spec, { mode: 'preview' }).replace('<script>window.__SPEC=', `<script>window.__PAUSED=${paused};window.__SPEC=`);

// ---------- export ----------

export type RenderJob = { id: string; status: 'queued' | 'rendering' | 'done' | 'error'; pct: number; error?: string; url: string | null; position?: number; bytes?: number };

async function audioDataUrl(uri: string): Promise<string | undefined> {
  try {
    const res = await fetch(uri);
    const blob = await res.blob();
    if (blob.size > 15_000_000) throw new Error('Use a music file under 15 MB.');
    return await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(r.error);
      r.readAsDataURL(blob);
    });
  } catch (e) {
    if (e instanceof Error && /15 MB/.test(e.message)) throw e;
    return undefined;
  }
}

/** Sends the reel to the server, which renders it with HyperFrames. Polls until done. */
export async function renderReel(reel: Reel, brand: Brand, onProgress: (j: RenderJob) => void): Promise<RenderJob> {
  const spec = await buildSpec(reel, brand);
  const audio = reel.music?.uri ? await audioDataUrl(reel.music.uri) : undefined;
  let job = await api<RenderJob>('/api/reels/render', { body: { spec, audio, name: reel.name }, timeoutMs: 120_000 });
  onProgress(job);
  while (job.status === 'queued' || job.status === 'rendering') {
    await new Promise((r) => setTimeout(r, 1500));
    job = await api<RenderJob>(`/api/reels/render/${job.id}`);
    onProgress(job);
  }
  if (job.status === 'error') throw new Error(job.error || 'Render failed');
  return job;
}

/** Downloads the MP4 (phone) so it can be saved or shared. */
export async function downloadReel(url: string, name: string): Promise<string> {
  if (Platform.OS === 'web') return url;
  const dir = new Directory(Paths.cache, 'reels');
  if (!dir.exists) dir.create();
  const dest = new File(dir, `${name.replace(/[^a-z0-9-]+/gi, '-').toLowerCase() || 'reel'}-${Date.now()}.mp4`);
  const f = await File.downloadFileAsync(url, dest);
  return f.uri;
}

export async function saveReelToPhotos(url: string, name: string) {
  if (Platform.OS === 'web') {
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name || 'reel'}.mp4`;
    a.target = '_blank';
    a.click();
    return true;
  }
  const perm = await requestPermissionsAsync(true);
  if (!perm.granted) return false;
  await Asset.create(await downloadReel(url, name));
  return true;
}

export async function shareReel(url: string, name: string) {
  if (Platform.OS === 'web') return saveReelToPhotos(url, name);
  const uri = await downloadReel(url, name);
  await Sharing.shareAsync(uri, { mimeType: 'video/mp4', UTI: 'public.mpeg-4', dialogTitle: 'Share reel' });
  return true;
}
