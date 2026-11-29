import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { removePhoto, wipeFiles } from './files';
import { today, uid } from './format';
import type { Design } from './design';
import type { Reel } from './reels';
import type { AppData, Brand, BrandBrain, Listing, Post } from './types';

const KEY = 'curbside:data:v1';

export const DEFAULT_BRAND: Brand = {
  name: '',
  brokerage: '',
  phone: '',
  email: '',
  license: '',
  color: '#1F4D3A',
  brokerageLine: true,
  enhanceLabel: true,
};

export const EMPTY_BRAIN: BrandBrain = { voice: [], about: '', serve: [], areas: [], phrases: [], avoid: [], emoji: 'some', cta: '', hashtags: [], examples: [], learnFromEdits: true };
/** Fills in defaults so data from older versions or the cloud always has every field. */
export const normalizeData = (d: Partial<AppData> | null | undefined): AppData => (d ? { ...EMPTY, ...d, brand: { ...DEFAULT_BRAND, ...d.brand } } as AppData : EMPTY);

export const brainOf = (b: Brand): BrandBrain => ({ ...EMPTY_BRAIN, ...(b.brain ?? {}) });

export const EMPTY: AppData = { version: 1, onboarded: false, brand: DEFAULT_BRAND, listings: [], posts: [] };

/** Writes this device's saved copy right away (sync, sign-out), so a remount can't reload an old one. */
export const writeLocalData = (d: AppData) => AsyncStorage.setItem(KEY, JSON.stringify(d)).catch(() => {});
export const wipeLocalData = () => writeLocalData(EMPTY);

type Store = {
  ready: boolean;
  data: AppData;
  setBrand: (b: Partial<Brand>) => void;
  finishOnboarding: (b: Partial<Brand>) => void;
  saveListing: (l: Listing) => void;
  deleteListing: (id: string) => void;
  addPosts: (p: Post[]) => void;
  updatePost: (id: string, patch: Partial<Post>) => void;
  deletePost: (id: string) => void;
  resetAll: () => Promise<void>;
  setAiConsent: (v: boolean) => void;
  saveDesign: (d: Design) => void;
  deleteDesign: (id: string) => void;
  setBrain: (b: Partial<BrandBrain>) => void;
  saveReel: (r: Reel) => void;
  deleteReel: (id: string) => void;
  /** Keeps a caption the agent edited and posted as an example of their voice. */
  rememberCaption: (text: string) => void;
  /** Swaps in a whole workspace (cloud sync: sign-in, another device's changes, sign-out). */
  replaceData: (d: AppData | null) => void;
};

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(EMPTY);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw) as AppData;
          setData({ ...EMPTY, ...parsed, brand: { ...DEFAULT_BRAND, ...parsed.brand } });
        }
      })
      .catch(() => {})
      .finally(() => {
        loaded.current = true;
        setReady(true);
      });
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    AsyncStorage.setItem(KEY, JSON.stringify(data)).catch(() => {});
  }, [data]);

  const setBrand = useCallback((b: Partial<Brand>) => setData((d) => ({ ...d, brand: { ...d.brand, ...b } })), []);
  const finishOnboarding = useCallback(
    (b: Partial<Brand>) => setData((d) => ({ ...d, onboarded: true, brand: { ...d.brand, ...b } })),
    [],
  );
  const saveListing = useCallback(
    (l: Listing) =>
      setData((d) => {
        const exists = d.listings.some((x) => x.id === l.id);
        return { ...d, listings: exists ? d.listings.map((x) => (x.id === l.id ? l : x)) : [l, ...d.listings] };
      }),
    [],
  );
  const deleteListing = useCallback(
    (id: string) =>
      setData((d) => {
        const gone = d.listings.find((l) => l.id === id);
        gone?.photos.forEach(removePhoto);
        Object.values(gone?.edits ?? {}).forEach((e) => removePhoto(e.uri));
        return { ...d, listings: d.listings.filter((l) => l.id !== id), posts: d.posts.filter((p) => p.listingId !== id) };
      }),
    [],
  );
  const addPosts = useCallback((p: Post[]) => setData((d) => ({ ...d, posts: [...d.posts, ...p] })), []);
  const updatePost = useCallback(
    (id: string, patch: Partial<Post>) =>
      setData((d) => ({ ...d, posts: d.posts.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),
    [],
  );
  const deletePost = useCallback((id: string) => setData((d) => ({ ...d, posts: d.posts.filter((p) => p.id !== id) })), []);
  const resetAll = useCallback(async () => {
    wipeFiles();
    await AsyncStorage.removeItem(KEY).catch(() => {});
    setData(EMPTY);
  }, []);

  const setAiConsent = useCallback((v: boolean) => setData((d) => ({ ...d, aiConsent: v })), []);
  const saveDesign = useCallback(
    (x: Design) =>
      setData((d) => {
        const list = d.designs ?? [];
        const next = { ...x, updatedAt: new Date().toISOString() };
        return { ...d, designs: list.some((y) => y.id === x.id) ? list.map((y) => (y.id === x.id ? next : y)) : [next, ...list] };
      }),
    [],
  );
  const setBrain = useCallback(
    (patch: Partial<BrandBrain>) => setData((d) => ({ ...d, brand: { ...d.brand, brain: { ...brainOf(d.brand), ...patch, updatedAt: new Date().toISOString() } } })),
    [],
  );
  const rememberCaption = useCallback(
    (text: string) =>
      setData((d) => {
        const brain = brainOf(d.brand);
        const t = text.trim();
        if (!brain.learnFromEdits || t.length < 60) return d;
        const key = t.slice(0, 80);
        const examples = [t, ...brain.examples.filter((x) => x.slice(0, 80) !== key)].slice(0, 8);
        return { ...d, brand: { ...d.brand, brain: { ...brain, examples } } };
      }),
    [],
  );
  const saveReel = useCallback(
    (x: Reel) =>
      setData((d) => {
        const list = d.reels ?? [];
        const next = { ...x, updatedAt: new Date().toISOString() };
        return { ...d, reels: list.some((y) => y.id === x.id) ? list.map((y) => (y.id === x.id ? next : y)) : [next, ...list] };
      }),
    [],
  );
  const deleteReel = useCallback((id: string) => setData((d) => ({ ...d, reels: (d.reels ?? []).filter((r) => r.id !== id) })), []);
  const deleteDesign = useCallback((id: string) => setData((d) => ({ ...d, designs: (d.designs ?? []).filter((x) => x.id !== id) })), []);

  const replaceData = useCallback((d: AppData | null) => setData(normalizeData(d)), []);

  const value = useMemo(
    () => ({ replaceData, ready, data, setBrand, finishOnboarding, saveListing, deleteListing, addPosts, updatePost, deletePost, resetAll, setAiConsent, saveDesign, deleteDesign, setBrain, rememberCaption, saveReel, deleteReel }),
    [replaceData, ready, data, setBrand, finishOnboarding, saveListing, deleteListing, addPosts, updatePost, deletePost, resetAll, setAiConsent, saveDesign, deleteDesign, setBrain, rememberCaption, saveReel, deleteReel],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside provider');
  return s;
}

export function useListing(id?: string) {
  const { data } = useStore();
  return data.listings.find((l) => l.id === id);
}

export function sampleListing(): Listing {
  const d = new Date();
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7));
  const p = (x: number) => String(x).padStart(2, '0');
  return {
    id: uid(),
    address: '1428 Linden Ave',
    city: 'Asheville',
    price: 685000,
    beds: 4,
    baths: 3,
    sqft: 2340,
    highlights: ['Kitchen with a big island', 'Victorian details and a covered porch', 'Bright bedrooms with big windows'],
    notes: 'Sample listing using CC0 photos (see assets/sample/SOURCES.md). Edit or delete it any time.',
    photos: ['sample:1', 'sample:2', 'sample:3', 'sample:4', 'sample:5'],
    status: 'active',
    openHouse: { date: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, time: '1–3 PM' },
    createdAt: today(),
  };
}
