import { money, num, shortMoney, specLine, streetOnly, uid } from './format';
import type { Brand, FormatId, Listing } from './types';

export type FontKey = 'serif' | 'display' | 'italic' | 'sans' | 'bold' | 'script';
export const FONT_NAMES: Record<FontKey, string> = {
  display: 'Instrument',
  italic: 'Instrument Italic',
  serif: 'Playfair',
  sans: 'Inter',
  bold: 'Inter Bold',
  script: 'Script',
};

/** All geometry is in fractions of the canvas width, so designs scale to any export size. */
export type Layer = {
  id: string;
  type: 'text' | 'image' | 'shape';
  x: number;
  y: number;
  w: number;
  /** image/shape height. Text height is measured. */
  h: number;
  opacity?: number;
  // text
  text?: string;
  font?: FontKey;
  size?: number;
  color?: string;
  align?: 'left' | 'center' | 'right';
  lineHeight?: number;
  upper?: boolean;
  /** Letter spacing as a fraction of the font size (0.15 = airy small caps). */
  tracking?: number;
  /** Soft drop shadow for text over photos. */
  shadow?: boolean;
  /** Rounded "bubble" behind each line (native story caption look). */
  highlight?: string;
  // image
  src?: string;
  /** 0 = square, >0 = rounded (fraction of width), -1 = circle, -2 = arch top. */
  radius?: number;
  /** Dark wash over a photo, 0–1. */
  dim?: number;
  /** Image is a stand-in the agent should replace (shows a hint in the editor). */
  placeholder?: boolean;
  // shape
  shape?: 'rect' | 'circle' | 'gradient' | 'arrow';
  fill?: string;
  fill2?: string;
  stroke?: string;
};

export type Page = { bg: string; layers: Layer[] };

export type Category = 'listing' | 'leads' | 'local' | 'authority' | 'story' | 'seasonal' | 'text';
export const CATEGORY_LABEL: Record<Category, string> = {
  listing: 'Listings',
  leads: 'Lead magnets',
  local: 'Local',
  authority: 'Authority',
  story: 'Stories',
  seasonal: 'Seasonal',
  text: 'Text posts',
};

export type Design = {
  id: string;
  name: string;
  category: Category;
  format: FormatId;
  pages: Page[];
  caption: string;
  templateId?: string;
  listingId?: string;
  createdAt: string;
  updatedAt: string;
};

export type Template = Omit<Design, 'id' | 'createdAt' | 'updatedAt' | 'listingId'> & {
  id: string;
  /** Content pillar for the done-for-you weekly plan. */
  pillar: 'listing' | 'local' | 'authority' | 'personal' | 'leads';
  needsListing?: boolean;
  tags?: string[];
};

export const ratio = (f: FormatId) => (f === 'story' ? 16 / 9 : f === 'square' ? 1 : 1.25);

// ---------- colors ----------
export const PALETTE = {
  ink: '#15171A',
  char: '#1F1D1A',
  taupe: '#BFB2A2',
  stone: '#8C8279',
  paper: '#F6F1E9',
  cream: '#FBF8F3',
  gold: '#C8963E',
  sand: '#E9DCC6',
  white: '#FFFFFF',
  muted: '#6B6F76',
  blush: '#EAD2C7',
  sage: '#C9D3C0',
};

export function color(c: string | undefined, brand: Brand): string {
  if (!c) return PALETTE.ink;
  if (c === 'none') return 'transparent';
  if (c === 'brand') return brand.color || '#1F4D3A';
  if (c in PALETTE) return PALETTE[c as keyof typeof PALETTE];
  return c;
}

// ---------- tokens (done-for-you auto-fill) ----------
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function tokens(brand: Brand, listing?: Listing, now = new Date()): Record<string, string> {
  const month = MONTHS[now.getMonth()];
  const city = listing?.city || brand.market || 'your town';
  const hl = listing?.highlights ?? [];
  return {
    name: brand.name || 'Your Name',
    first: (brand.name || 'Your Name').split(' ')[0],
    brokerage: brand.brokerage || 'Your Brokerage',
    phone: brand.phone || '(555) 555-0123',
    email: brand.email || 'you@brokerage.com',
    license: brand.license ? `Lic. ${brand.license}` : '',
    city,
    CITY: city.toUpperCase(),
    market: brand.market || city,
    price: listing ? money(listing.price) : '$000,000',
    shortprice: listing ? shortMoney(listing.price) : '$000K',
    address: listing ? [listing.address, listing.city].filter(Boolean).join(', ') : '123 Main Street',
    street: listing ? streetOnly(listing.address) : '123 Main Street',
    beds: listing?.beds ? String(listing.beds) : '3',
    baths: listing?.baths ? String(listing.baths) : '2',
    sqft: listing?.sqft ? num(listing.sqft) : '1,850',
    specs: listing ? specLine(listing) : '3 bd  ·  2 ba  ·  1,850 sq ft',
    h1: hl[0] || 'Light-filled living spaces',
    h2: hl[1] || 'An updated kitchen',
    h3: hl[2] || 'A private backyard',
    ohdate: listing?.openHouse?.date ? new Date(listing.openHouse.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) : 'Saturday',
    ohtime: listing?.openHouse?.time || '1–3 PM',
    month,
    MONTH: month.toUpperCase(),
    nextmonth: MONTHS[(now.getMonth() + 1) % 12],
    year: String(now.getFullYear()),
  };
}

export const fillTokens = (s: string, t: Record<string, string>) => s.replace(/\{\{(\w+)\}\}/g, (_, k) => t[k] ?? '');

/** Turn a template into the agent's own editable design: tokens become plain text, photos become their listing's. */
export function instantiate(t: Template, brand: Brand, listing?: Listing): Design {
  const tk = tokens(brand, listing);
  const photos = listing?.photos ?? [];
  const now = new Date().toISOString();
  const resolveSrc = (src?: string) => {
    if (!src) return src;
    const m = /^photo:(\d+)$/.exec(src);
    if (m) return photos.length ? photos[Number(m[1]) % photos.length] : `sample:${(Number(m[1]) % 5) + 1}`;
    if (src === 'headshot') return brand.headshot ?? 'headshot';
    return src;
  };
  return {
    id: uid(),
    name: t.name,
    category: t.category,
    format: t.format,
    templateId: t.id,
    listingId: listing?.id,
    caption: fillTokens(t.caption, tk),
    createdAt: now,
    updatedAt: now,
    pages: t.pages.map((p) => ({
      bg: p.bg,
      layers: p.layers.map((l) => ({
        ...l,
        id: uid(),
        text: l.text != null ? fillTokens(l.text, tk) : undefined,
        src: resolveSrc(l.src),
        placeholder: l.placeholder || (!!l.src?.startsWith('photo:') && !photos.length) || undefined,
      })),
    })),
  };
}

// ---------- builders for template authoring ----------
let n = 0;
const lid = () => `l${n++}`;
export const T = (text: string, x: number, y: number, w: number, size: number, font: FontKey = 'sans', c = 'ink', extra: Partial<Layer> = {}): Layer => ({
  id: lid(), type: 'text', text, x, y, w, h: 0, size, font, color: c, align: 'left', ...extra,
});
export const TC = (text: string, y: number, size: number, font: FontKey = 'sans', c = 'ink', extra: Partial<Layer> = {}): Layer =>
  T(text, 0.08, y, 0.84, size, font, c, { align: 'center', ...extra });
export const I = (src: string, x: number, y: number, w: number, h: number, extra: Partial<Layer> = {}): Layer => ({
  id: lid(), type: 'image', src, x, y, w, h, radius: 0, ...extra,
});
export const R = (x: number, y: number, w: number, h: number, fill: string, extra: Partial<Layer> = {}): Layer => ({
  id: lid(), type: 'shape', shape: 'rect', x, y, w, h, fill, radius: 0, ...extra,
});
export const O = (x: number, y: number, d: number, fill: string, extra: Partial<Layer> = {}): Layer => ({
  id: lid(), type: 'shape', shape: 'circle', x, y, w: d, h: d, fill, ...extra,
});
/** Thin hand-drawn-style arrow pointing right. */
export const A = (x: number, y: number, w: number, c = 'white'): Layer => ({ id: lid(), type: 'shape', shape: 'arrow', x, y, w, h: w * 0.12, fill: c });
/** Outline-only box. */
export const B = (x: number, y: number, w: number, h: number, stroke: string, extra: Partial<Layer> = {}): Layer => ({ id: lid(), type: 'shape', shape: 'rect', x, y, w, h, fill: 'none', stroke, radius: 0, ...extra });
export const G = (x: number, y: number, w: number, h: number, from: string, to: string): Layer => ({
  id: lid(), type: 'shape', shape: 'gradient', x, y, w, h, fill: from, fill2: to,
});
