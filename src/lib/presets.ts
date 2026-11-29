import type { Adjust, PresetId } from './types';

export const IDENTITY: Adjust = { exposure: 1, contrast: 1, saturation: 1, warmth: 0 };

export const PRESETS: { id: PresetId; name: string; adjust: Adjust; blurb: string }[] = [
  { id: 'original', name: 'Original', adjust: IDENTITY, blurb: 'As shot' },
  { id: 'auto', name: 'Auto', adjust: IDENTITY, blurb: 'Balanced for this photo' },
  { id: 'airy', name: 'Bright & Airy', adjust: { exposure: 1.16, contrast: 0.94, saturation: 1.02, warmth: 0.01 }, blurb: 'Lifts dark interiors' },
  { id: 'warm', name: 'Warm Welcome', adjust: { exposure: 1.06, contrast: 1.04, saturation: 1.08, warmth: 0.06 }, blurb: 'Cozy, golden light' },
  { id: 'crisp', name: 'Crisp', adjust: { exposure: 1.03, contrast: 1.14, saturation: 1.12, warmth: -0.01 }, blurb: 'Punchy exteriors' },
  { id: 'twilight', name: 'Dusk', adjust: { exposure: 0.97, contrast: 1.1, saturation: 1.14, warmth: -0.05 }, blurb: 'Cool evening tone' },
];

type M = number[]; // 4x5 row-major

const mul = (a: M, b: M): M => {
  // (a ∘ b): apply b, then a. Treat as 5x5 with implicit last row [0 0 0 0 1].
  const out: M = new Array(20).fill(0);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 5; c++) {
      let v = c === 4 ? a[r * 5 + 4] : 0;
      for (let k = 0; k < 4; k++) v += a[r * 5 + k] * b[k * 5 + c];
      out[r * 5 + c] = v;
    }
  }
  return out;
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function blend(adj: Adjust, t: number): Adjust {
  return {
    exposure: lerp(1, adj.exposure, t),
    contrast: lerp(1, adj.contrast, t),
    saturation: lerp(1, adj.saturation, t),
    warmth: lerp(0, adj.warmth, t),
  };
}

/** Skia ColorMatrix (20 values, offsets normalized to 0–1). Light & color only — never changes what's in the photo. */
export function toMatrix({ exposure: e, contrast: c, saturation: s, warmth: w }: Adjust): M {
  const exposure: M = [e, 0, 0, 0, 0, 0, e, 0, 0, 0, 0, 0, e, 0, 0, 0, 0, 0, 1, 0];
  const o = (1 - c) / 2;
  const contrast: M = [c, 0, 0, 0, o, 0, c, 0, 0, o, 0, 0, c, 0, o, 0, 0, 0, 1, 0];
  const lr = 0.2126, lg = 0.7152, lb = 0.0722;
  const sr = (1 - s) * lr, sg = (1 - s) * lg, sb = (1 - s) * lb;
  const sat: M = [sr + s, sg, sb, 0, 0, sr, sg + s, sb, 0, 0, sr, sg, sb + s, 0, 0, 0, 0, 0, 1, 0];
  const warm: M = [1 + w, 0, 0, 0, 0, 0, 1 + w * 0.3, 0, 0, 0, 0, 0, 1 - w, 0, 0, 0, 0, 0, 1, 0];
  return mul(warm, mul(sat, mul(contrast, exposure)));
}

/**
 * Auto-enhance: reads a small thumbnail of the photo and corrects exposure,
 * flat contrast and color casts. Pixel data is RGBA bytes.
 */
export function analyze(px: Uint8Array | Float32Array): Adjust {
  const scale = px instanceof Float32Array ? 1 : 255;
  let n = 0, sum = 0, sumSq = 0, r = 0, b = 0, sat = 0;
  for (let i = 0; i < px.length; i += 4) {
    const R = px[i] / scale, G = px[i + 1] / scale, B = px[i + 2] / scale;
    const L = 0.2126 * R + 0.7152 * G + 0.0722 * B;
    sum += L; sumSq += L * L; r += R; b += B;
    sat += Math.max(R, G, B) - Math.min(R, G, B);
    n++;
  }
  if (!n) return IDENTITY;
  const mean = sum / n;
  const std = Math.sqrt(Math.max(sumSq / n - mean * mean, 0));
  const cast = (b - r) / n; // >0 = too blue
  const avgSat = sat / n;
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  return {
    exposure: clamp(0.52 / Math.max(mean, 0.05), 0.92, 1.38),
    contrast: clamp(1 + (0.22 - std) * 0.9, 0.95, 1.16),
    saturation: clamp(1 + (0.22 - avgSat) * 0.8, 1, 1.18),
    warmth: clamp(cast * 0.6, -0.06, 0.07),
  };
}

export function adjustFor(preset: PresetId, auto: Adjust | undefined, strength: number): Adjust {
  if (preset === 'original') return IDENTITY;
  const base = preset === 'auto' ? auto ?? IDENTITY : PRESETS.find((p) => p.id === preset)!.adjust;
  return blend(base, strength);
}
