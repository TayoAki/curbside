import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import { sessionToken } from './api';
import { persistBase64 } from './files';
import type { Brand, EditMode, Listing, PhotoEdit, PostKind, Slide, Tone, Platform as Social } from './types';

/** Base URL of server/ai-server.mjs, e.g. https://curbside-ai.up.railway.app */
export const AI_BASE = process.env.EXPO_PUBLIC_AI_API_URL?.replace(/\/$/, '');
const AI_KEY = process.env.EXPO_PUBLIC_AI_APP_KEY ?? '';
export const aiEnabled = !!AI_BASE;

async function post<T>(path: string, body: unknown, timeoutMs = 90_000): Promise<T> {
  if (!AI_BASE) throw new Error('AI is not configured');
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(AI_BASE + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-curbside-key': AI_KEY, ...(sessionToken() ? { Authorization: `Bearer ${sessionToken()}` } : {}) },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const json = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) throw new Error(json.error || `AI request failed (${res.status})`);
    return json;
  } catch (e: any) {
    if (e?.name === 'AbortError') throw new Error('The AI took too long. Try again.');
    throw e;
  } finally {
    clearTimeout(t);
  }
}

const listingFacts = (l: Listing) => ({
  address: l.address,
  city: l.city,
  price: l.price,
  beds: l.beds,
  baths: l.baths,
  sqft: l.sqft,
  highlights: l.highlights,
  status: l.status,
  openHouse: l.openHouse,
});
export const brainFacts = (b: Brand) => {
  const x = b.brain;
  if (!x) return undefined;
  return { voice: x.voice, about: x.about, serve: x.serve, areas: x.areas, phrases: x.phrases, avoid: x.avoid, emoji: x.emoji, cta: x.cta, hashtags: x.hashtags, summary: x.summary, examples: x.examples.slice(0, 4) };
};
const brandFacts = (b: Brand) => ({ name: b.name, brokerage: b.brokerage, license: b.license, brokerageLine: b.brokerageLine, market: b.market, brain: brainFacts(b) });

export type LearnedVoice = { summary: string; voice: string[]; phrases: string[]; avoid: string[]; emoji: 'none' | 'some' | 'lots'; cta: string; hashtags: string[] };
/** Reads captions the agent wrote and describes their voice. */
export async function aiLearnVoice(captions: string[], brand: Brand): Promise<LearnedVoice> {
  return post<LearnedVoice>('/v1/learn-voice', { captions: captions.slice(0, 12), brand: { name: brand.name, market: brand.market } }, 60_000);
}

export type CarouselResult = { slides: Slide[]; caption: string };

/** Photo-aware carousel copy. `photos` are small JPEG data URLs, index-aligned with listing.photos. */
export async function aiCarousel(args: {
  kind: PostKind;
  tone: Tone;
  platform: Social;
  listing: Listing;
  brand: Brand;
  photos: string[];
}): Promise<CarouselResult> {
  const r = await post<{
    hook: string;
    subhook: string;
    slides: { photo: number; text: string }[];
    reveal_title: string;
    reveal_text: string;
    cta_title: string;
    cta_text: string;
    caption: string;
  }>('/v1/carousel', { ...args, listing: listingFacts(args.listing), brand: brandFacts(args.brand) });

  const n = args.listing.photos.length;
  const valid = (p: number) => Number.isInteger(p) && p >= 0 && p < n;
  const body = r.slides.filter((s) => valid(s.photo));
  const slides: Slide[] = [{ kind: 'cover', photo: 0, title: r.hook, text: r.subhook }];
  if (args.kind === 'before_after') {
    const staged = new Set(Object.entries(args.listing.edits ?? {}).filter(([, e]) => e.mode === 'stage').map(([u]) => args.listing.photos.indexOf(u)));
    slides[0] = { ...slides[0], photo: [...staged][0] ?? 0, edited: true };
    body.filter((s) => staged.has(s.photo)).forEach((s) => slides.push({ kind: 'compare', photo: s.photo, text: s.text }));
  } else {
    body.filter((s) => s.photo !== 0).forEach((s) => slides.push({ kind: 'photo', photo: s.photo, text: s.text }));
    if (r.reveal_title) slides.push({ kind: 'reveal', title: r.reveal_title, text: r.reveal_text });
  }
  slides.push({ kind: 'cta', title: r.cta_title, text: r.cta_text });
  return { slides, caption: r.caption };
}

export async function aiCaption(args: { kind: PostKind; tone: Tone; platform: Social; listing: Listing; brand: Brand; enhanced: boolean }) {
  const r = await post<{ caption: string }>('/v1/caption', { ...args, listing: listingFacts(args.listing), brand: brandFacts(args.brand) }, 60_000);
  return r.caption.trim();
}

export const STAGE_STYLES = ['Modern', 'Scandinavian', 'Farmhouse', 'Coastal', 'Mid-century'];

/** Sends one photo to OpenAI's image editor via the server and saves the result next to the original. */
export async function aiEditPhoto(imageDataUrl: string, mode: EditMode, style?: string): Promise<PhotoEdit> {
  const r = await post<{ image: string; format?: string }>('/v1/edit-photo', { image: imageDataUrl, mode, style }, 180_000);
  const ext = r.format === 'jpeg' ? 'jpg' : r.format || 'png';
  const uri = Platform.OS === 'web' ? `data:image/${ext === 'jpg' ? 'jpeg' : ext};base64,${r.image}` : persistBase64(r.image, ext);
  return { uri, mode, style, at: new Date().toISOString() };
}

export const fileExists = (uri: string) => {
  try {
    return Platform.OS === 'web' || /^(sample:|https?:)/.test(uri) || new File(uri).exists;
  } catch {
    return false;
  }
};
