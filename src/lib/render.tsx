import { drawAsImage, Image as SkImageNode, ImageFormat, Skia, SkImage, useTypeface } from '@shopify/react-native-skia';
import * as Clipboard from 'expo-clipboard';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { useEffect, useState } from 'react';
import { Platform, Image as RNImage } from 'react-native';

import { DesignFonts, DesignScene } from '@/components/DesignScene';
import { Design, ratio } from './design';

import { FORMAT_SIZE, Fonts, PostScene, SceneProps } from '@/components/PostScene';
import { SlideScene, SlideSceneProps } from '@/components/SlideScene';
import { exportFile, photoSource } from './files';
import { analyze } from './presets';
import type { Adjust, Brand, FormatId } from './types';

export function useSkiaFonts(): Fonts | null {
  const serif = useTypeface(require('@expo-google-fonts/playfair-display/600SemiBold/PlayfairDisplay_600SemiBold.ttf'));
  const sans = useTypeface(require('@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf'));
  const bold = useTypeface(require('@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf'));
  return serif && sans && bold ? { serif, sans, bold } : null;
}

export function useDesignFonts(): DesignFonts | null {
  const display = useTypeface(require('@expo-google-fonts/instrument-serif/400Regular/InstrumentSerif_400Regular.ttf'));
  const italic = useTypeface(require('@expo-google-fonts/instrument-serif/400Regular_Italic/InstrumentSerif_400Regular_Italic.ttf'));
  const serif = useTypeface(require('@expo-google-fonts/playfair-display/600SemiBold/PlayfairDisplay_600SemiBold.ttf'));
  const sans = useTypeface(require('@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf'));
  const bold = useTypeface(require('@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf'));
  const script = useTypeface(require('@expo-google-fonts/great-vibes/400Regular/GreatVibes_400Regular.ttf'));
  return display && italic && serif && sans && bold && script ? { display, italic, serif, sans, bold, script } : null;
}

/** Loads every image a design uses (listing photos, headshot, samples) into Skia. */
export function useDesignImages(srcs: string[]) {
  const [map, setMap] = useState<Record<string, SkImage | null>>({});
  const key = [...new Set(srcs)].sort().join('|');
  useEffect(() => {
    let alive = true;
    const missing = key.split('|').filter((s) => s && !(s in map));
    if (!missing.length) return;
    Promise.all(missing.map(async (s) => [s, s === 'headshot' ? null : await loadSkImage(photoSource(s))] as const)).then((pairs) => {
      if (alive) setMap((m) => ({ ...m, ...Object.fromEntries(pairs) }));
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return map;
}

export const designSrcs = (d: { pages: { layers: { src?: string }[] }[] }) =>
  d.pages.flatMap((p) => p.layers.map((l) => l.src).filter((s): s is string => !!s));

export async function renderDesignPages(d: Design, brand: Brand, fonts: DesignFonts, images: Record<string, SkImage | null>, pages?: number[]): Promise<string[]> {
  const { w, h } = FORMAT_SIZE[d.format];
  const all = { ...images };
  for (const s of designSrcs(d)) if (!(s in all)) all[s] = s === 'headshot' ? null : await loadSkImage(photoSource(s));
  const out: string[] = [];
  for (const i of pages ?? d.pages.map((_, j) => j)) {
    out.push(await renderElementToFile(<DesignScene page={d.pages[i]} width={w} height={h} brand={brand} fonts={fonts} images={all} />, d.format, `design-${d.id}-${i + 1}`));
  }
  return out;
}

/** Small preview image (data URL) for template galleries; avoids one GPU canvas per thumbnail. */
export async function designThumb(d: Design, brand: Brand, fonts: DesignFonts, images: Record<string, SkImage | null>, width = 300): Promise<string | null> {
  const h = Math.round(width * ratio(d.format));
  const img = await drawAsImage(<DesignScene page={d.pages[0]} width={width} height={h} brand={brand} fonts={fonts} images={images} />, { width, height: h });
  const b64 = img?.encodeToBase64(ImageFormat.JPEG, 80);
  return b64 ? `data:image/jpeg;base64,${b64}` : null;
}

/** Auto-enhance analysis on a 48×60 thumbnail. */
export async function analyzePhoto(img: SkImage): Promise<Adjust | undefined> {
  try {
    const w = 48, h = 60;
    const thumb = await drawAsImage(<SkImageNode image={img} x={0} y={0} width={w} height={h} fit="cover" />, { width: w, height: h });
    const px = thumb?.readPixels();
    return px ? analyze(px) : undefined;
  } catch {
    return undefined;
  }
}

/** Load any photo (file uri or bundled asset) into a Skia image for offscreen export. */
export async function loadSkImage(source: any): Promise<SkImage | null> {
  if (source == null) return null;
  try {
    const uri: string | undefined = typeof source === 'string' ? source : typeof source === 'object' && source?.uri ? source.uri : RNImage.resolveAssetSource(source)?.uri;
    if (!uri) return null;
    const data = await Skia.Data.fromURI(uri);
    return Skia.Image.MakeImageFromEncoded(data);
  } catch {
    return null;
  }
}

/** Downscaled JPEG data URL of a photo, for sending to the AI server. */
export async function photoDataUrl(source: any, maxSide = 1024, quality = 82): Promise<string | null> {
  const img = await loadSkImage(source);
  if (!img) return null;
  const k = Math.min(1, maxSide / Math.max(img.width(), img.height()));
  const w = Math.round(img.width() * k), h = Math.round(img.height() * k);
  const out = k < 1 ? await drawAsImage(<SkImageNode image={img} x={0} y={0} width={w} height={h} fit="fill" />, { width: w, height: h }) : img;
  const b64 = out?.encodeToBase64(ImageFormat.JPEG, quality);
  return b64 ? `data:image/jpeg;base64,${b64}` : null;
}

export async function renderToFile(props: Omit<SceneProps, 'width' | 'height'>, format: FormatId, name: string): Promise<string> {
  const { w, h } = FORMAT_SIZE[format];
  return renderElementToFile(<PostScene {...props} width={w} height={h} />, format, name);
}

export async function renderSlideToFile(props: Omit<SlideSceneProps, 'width' | 'height'>, format: FormatId, name: string): Promise<string> {
  const { w, h } = FORMAT_SIZE[format];
  return renderElementToFile(<SlideScene {...props} width={w} height={h} />, format, name);
}

async function renderElementToFile(el: React.ReactElement, format: FormatId, name: string): Promise<string> {
  const { w, h } = FORMAT_SIZE[format];
  const img = await drawAsImage(el, { width: w, height: h });
  if (!img) throw new Error('Could not render image');
  const b64 = img.encodeToBase64(ImageFormat.JPEG, 92);
  if (Platform.OS === 'web') return `data:image/jpeg;base64,${b64}`;
  const file = exportFile(`${name}.jpg`);
  file.write(b64, { encoding: 'base64' });
  return file.uri;
}

export async function saveToPhotos(uris: string[]): Promise<boolean> {
  if (Platform.OS === 'web') {
    uris.forEach((u, i) => {
      const a = document.createElement('a');
      a.href = u;
      a.download = `curbside-${i + 1}.jpg`;
      a.click();
    });
    return true;
  }
  const perm = await requestPermissionsAsync(true);
  if (!perm.granted) return false;
  for (const u of uris) await Asset.create(u);
  return true;
}

export async function shareImage(uri: string) {
  if (Platform.OS === 'web' || !(await Sharing.isAvailableAsync())) return saveToPhotos([uri]);
  await Sharing.shareAsync(uri, { mimeType: 'image/jpeg', UTI: 'public.jpeg', dialogTitle: 'Share post' });
  return true;
}

export const copyCaption = (text: string) => Clipboard.setStringAsync(text);
