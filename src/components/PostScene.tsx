import {
  ColorMatrix,
  Group,
  Image,
  LinearGradient,
  Rect,
  RoundedRect,
  Skia,
  SkImage,
  SkTypeface,
  Text,
  vec,
} from '@shopify/react-native-skia';

import { money, shortMoney, specLine, streetOnly } from '@/lib/format';
import type { Brand, FormatId, Listing, PostKind, TemplateId } from '@/lib/types';

export const FORMAT_SIZE: Record<FormatId, { w: number; h: number; label: string }> = {
  feed: { w: 1080, h: 1350, label: 'Feed 4:5' },
  square: { w: 1080, h: 1080, label: 'Square' },
  story: { w: 1080, h: 1920, label: 'Story 9:16' },
};

export type Fonts = { serif: SkTypeface; sans: SkTypeface; bold: SkTypeface };

export type SceneProps = {
  width: number;
  height: number;
  photo: SkImage | null;
  headshot?: SkImage | null;
  fonts: Fonts;
  matrix: number[];
  template: TemplateId;
  kind: PostKind;
  listing: Listing;
  brand: Brand;
  enhancedLabel: boolean;
  /** Overrides the label text, e.g. "Virtually staged" for AI-edited photos. */
  labelText?: string;
  /** 0 = cover. Higher numbers render a clean carousel slide. */
  slide?: number;
  slideCount?: number;
};

export const font = (tf: SkTypeface, size: number) => Skia.Font(tf, size);

/** Shrinks text to fit, then ellipsizes. Returns font + final string. */
export function fit(tf: SkTypeface, text: string, maxW: number, size: number, min = size * 0.6) {
  let sz = size;
  let f = font(tf, sz);
  while (sz > min && f.measureText(text).width > maxW) {
    sz -= Math.max(1, size * 0.04);
    f = font(tf, sz);
  }
  let t = text;
  while (t.length > 3 && f.measureText(t).width > maxW) t = t.slice(0, -2).trimEnd() + '…';
  if (t !== text && !t.endsWith('…')) t += '…';
  return { f, t, w: f.measureText(t).width };
}

export function headline(kind: PostKind, l: Listing): { eyebrow: string; title: string; sub?: string } {
  const city = (l.city || '').toUpperCase();
  switch (kind) {
    case 'coming_soon':
      return { eyebrow: city || 'NEW LISTING', title: 'Coming Soon' };
    case 'just_listed':
      return { eyebrow: city || 'NEW LISTING', title: 'Just Listed' };
    case 'tour':
      return { eyebrow: 'SWIPE TO TOUR', title: 'Take the Tour' };
    case 'feature':
      return { eyebrow: 'THE DETAILS', title: l.highlights[0] || 'Made to be lived in' };
    case 'neighborhood':
      return { eyebrow: 'THE NEIGHBORHOOD', title: `Living in ${l.city || 'town'}` };
    case 'open_house': {
      const d = l.openHouse?.date ? new Date(l.openHouse.date + 'T12:00:00') : null;
      const sub = d ? d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) + (l.openHouse?.time ? ` · ${l.openHouse.time}` : '') : 'This weekend';
      return { eyebrow: 'YOU’RE INVITED', title: 'Open House', sub };
    }
    case 'price_improved':
      return { eyebrow: 'PRICE IMPROVEMENT', title: 'New Price' };
    case 'under_contract':
      return { eyebrow: city || 'UPDATE', title: 'Under Contract' };
    case 'just_sold':
      return { eyebrow: city || 'CLOSED', title: 'Just Sold' };
    case 'price_point':
      return { eyebrow: city || 'THIS MARKET', title: `What ${shortMoney(l.price) || 'it'} gets you` };
    case 'guess_price':
      return { eyebrow: city || 'YOUR GUESS?', title: 'Guess the price' };
    case 'before_after':
      return { eyebrow: 'SWIPE TO SEE', title: 'Empty vs Staged' };
  }
}

export function Photo({ img, x, y, w, h, matrix }: { img: SkImage | null; x: number; y: number; w: number; h: number; matrix: number[] }) {
  if (!img) return <Rect x={x} y={y} width={w} height={h} color="#D9D4CA" />;
  return (
    <Image image={img} x={x} y={y} width={w} height={h} fit="cover">
      <ColorMatrix matrix={matrix} />
    </Image>
  );
}

export function Headshot({ img, cx, cy, r, color, initials, fonts }: { img?: SkImage | null; cx: number; cy: number; r: number; color: string; initials: string; fonts: Fonts }) {
  if (img) {
    const clip = Skia.RRectXY(Skia.XYWHRect(cx - r, cy - r, r * 2, r * 2), r, r);
    return (
      <Group clip={clip}>
        <Image image={img} x={cx - r} y={cy - r} width={r * 2} height={r * 2} fit="cover" />
      </Group>
    );
  }
  const f = font(fonts.bold, r * 0.8);
  const w = f.measureText(initials).width;
  return (
    <Group>
      <RoundedRect x={cx - r} y={cy - r} width={r * 2} height={r * 2} r={r} color={color} />
      <Text x={cx - w / 2} y={cy + r * 0.28} text={initials} font={f} color="#fff" />
    </Group>
  );
}

export function EnhancedTag({ x, y, u, fonts, dark, text }: { x: number; y: number; u: number; fonts: Fonts; dark?: boolean; text?: string }) {
  const f = font(fonts.sans, u * 2.2);
  const t = text ?? 'Enhanced: light & color';
  const w = f.measureText(t).width + u * 3;
  return (
    <Group>
      <RoundedRect x={x - w} y={y} width={w} height={u * 4.2} r={u * 2.1} color={dark ? 'rgba(255,255,255,0.86)' : 'rgba(0,0,0,0.45)'} />
      <Text x={x - w + u * 1.5} y={y + u * 2.85} text={t} font={f} color={dark ? '#15171A' : '#fff'} />
    </Group>
  );
}

export const initialsOf = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('') || '•';

export function PostScene(p: SceneProps) {
  const { width: W, height: H, fonts, listing: l, brand: b, matrix } = p;
  const u = W / 100;
  const color = b.color || '#1F4D3A';
  const hd = headline(p.kind, l);
  const price = money(l.price);
  const spec = specLine(l);
  const street = streetOnly(l.address);
  const contact = [b.brokerage, b.phone].filter(Boolean).join('  ·  ');
  const story = H / W > 1.5;

  // Carousel inner slides: clean photo, small branding.
  if (p.slide && p.slide > 0) {
    const tag = fit(fonts.bold, b.name || street, W * 0.5, u * 2.8);
    const count = fit(fonts.bold, `${p.slide + 1}/${p.slideCount ?? p.slide + 1}`, W, u * 2.6);
    return (
      <Group>
        <Photo img={p.photo} x={0} y={0} w={W} h={H} matrix={matrix} />
        <RoundedRect x={u * 4} y={H - u * 10} width={tag.w + u * 4} height={u * 6} r={u * 3} color={color} />
        <Text x={u * 6} y={H - u * 6.1} text={tag.t} font={tag.f} color="#fff" />
        <RoundedRect x={W - u * 4 - count.w - u * 3} y={u * 4} width={count.w + u * 3} height={u * 5} r={u * 2.5} color="rgba(0,0,0,0.45)" />
        <Text x={W - u * 4 - count.w - u * 1.5} y={u * 7.4} text={count.t} font={count.f} color="#fff" />
        {p.enhancedLabel ? <EnhancedTag x={W - u * 4} y={H - u * 9.1} u={u} fonts={fonts} text={p.labelText} /> : null}
      </Group>
    );
  }

  if (p.template === 'gallery') {
    const m = u * 5;
    const ph = H - m * 2 - u * 44;
    const eb = fit(fonts.bold, hd.eyebrow === (l.city || '').toUpperCase() ? hd.title.toUpperCase() : hd.eyebrow, W - m * 2, u * 2.8);
    const title = fit(fonts.serif, p.kind === 'feature' || p.kind === 'neighborhood' ? hd.title : price, W - m * 2, u * 8.4, u * 4.5);
    const sub = fit(fonts.sans, hd.sub || [spec, p.kind === 'feature' ? price : ''].filter(Boolean).join('  ·  '), W - m * 2, u * 3.1);
    const addr = fit(fonts.sans, [street, l.city].filter(Boolean).join(', '), W - m * 2, u * 3.1);
    const name = fit(fonts.bold, b.name, W * 0.6, u * 3.1);
    const bro = fit(fonts.sans, contact, W * 0.62, u * 2.5);
    const ty = m + ph + u * 7.5;
    const footY = H - m - u * 4.5;
    return (
      <Group>
        <Rect x={0} y={0} width={W} height={H} color="#F6F4EF" />
        <Group clip={Skia.RRectXY(Skia.XYWHRect(m, m, W - m * 2, ph), u * 2, u * 2)}>
          <Photo img={p.photo} x={m} y={m} w={W - m * 2} h={ph} matrix={matrix} />
        </Group>
        {p.enhancedLabel ? <EnhancedTag x={W - m - u * 2} y={m + ph - u * 6.5} u={u} fonts={fonts} text={p.labelText} /> : null}
        <Text x={m} y={ty} text={eb.t} font={eb.f} color={color} />
        <Text x={m} y={ty + u * 9.5} text={title.t} font={title.f} color="#15171A" />
        <Text x={m} y={ty + u * 15} text={sub.t} font={sub.f} color="#5B6068" />
        <Text x={m} y={ty + u * 19.5} text={addr.t} font={addr.f} color="#5B6068" />
        <Rect x={m} y={footY - u * 6} width={W - m * 2} height={1.5} color="#E0DBD1" />
        <Headshot img={p.headshot} cx={m + u * 4.5} cy={footY} r={u * 4.5} color={color} initials={initialsOf(b.name)} fonts={fonts} />
        <Text x={m + u * 12} y={footY - u * 0.4} text={name.t} font={name.f} color="#15171A" />
        <Text x={m + u * 12} y={footY + u * 3.4} text={bro.t} font={bro.f} color="#5B6068" />
      </Group>
    );
  }

  if (p.template === 'bold') {
    const lab = fit(fonts.bold, hd.title.toUpperCase(), W * 0.8, u * 7);
    const pr = fit(fonts.serif, p.kind === 'open_house' && hd.sub ? hd.sub : price, W * 0.72, u * (p.kind === 'open_house' ? 4.6 : 6.4), u * 3.4);
    const sp = fit(fonts.sans, [spec, street].filter(Boolean).join('  ·  '), W * 0.72, u * 2.8);
    const name = fit(fonts.bold, [b.name, b.brokerage].filter(Boolean).join(' · '), W * 0.9, u * 2.8);
    const by = story ? H - u * 34 : H - u * 26;
    return (
      <Group>
        <Photo img={p.photo} x={0} y={0} w={W} h={H} matrix={matrix} />
        <Rect x={0} y={H * 0.55} width={W} height={H * 0.45}>
          <LinearGradient start={vec(0, H * 0.55)} end={vec(0, H)} colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.55)']} />
        </Rect>
        <Rect x={0} y={story ? u * 14 : u * 7} width={lab.w + u * 10} height={u * 14} color={color} />
        <Text x={u * 5} y={(story ? u * 14 : u * 7) + u * 9.6} text={lab.t} font={lab.f} color="#fff" />
        <RoundedRect x={u * 5} y={by} width={Math.max(pr.w, sp.w) + u * 8} height={u * 15} r={u * 2.5} color="#FFFFFF" />
        <Text x={u * 9} y={by + u * 7.2} text={pr.t} font={pr.f} color="#15171A" />
        <Text x={u * 9} y={by + u * 11.6} text={sp.t} font={sp.f} color="#5B6068" />
        <Text x={u * 5} y={H - u * (story ? 12 : 5)} text={name.t} font={name.f} color="#fff" />
        {p.enhancedLabel ? <EnhancedTag x={W - u * 4} y={u * 4} u={u} fonts={fonts} text={p.labelText} /> : null}
      </Group>
    );
  }

  if (p.template === 'clean') {
    const m = u * 5;
    const ch = u * 23;
    const cy = H - m - ch - (story ? u * 10 : 0);
    const eb = fit(fonts.bold, hd.eyebrow, W - m * 2 - u * 20, u * 2.6);
    const title = fit(fonts.serif, hd.title + (p.kind === 'tour' ? ' →' : ''), W - m * 2 - u * 20, u * 6.2, u * 3.6);
    const line = fit(fonts.sans, hd.sub || [price, spec].filter(Boolean).join('  ·  '), W - m * 2 - u * 20, u * 3);
    return (
      <Group>
        <Photo img={p.photo} x={0} y={0} w={W} h={H} matrix={matrix} />
        <RoundedRect x={m} y={cy} width={W - m * 2} height={ch} r={u * 3} color="rgba(255,255,255,0.96)" />
        <Text x={m + u * 5} y={cy + u * 7} text={eb.t} font={eb.f} color={color} />
        <Text x={m + u * 5} y={cy + u * 14} text={title.t} font={title.f} color="#15171A" />
        <Text x={m + u * 5} y={cy + u * 19} text={line.t} font={line.f} color="#5B6068" />
        <Headshot img={p.headshot} cx={W - m - u * 10} cy={cy + ch / 2} r={u * 6} color={color} initials={initialsOf(b.name)} fonts={fonts} />
        {p.enhancedLabel ? <EnhancedTag x={W - u * 4} y={u * 4} u={u} fonts={fonts} text={p.labelText} /> : null}
      </Group>
    );
  }

  // editorial (default)
  const m = u * 6;
  const bar = u * 10;
  const barY = H - bar;
  const baseY = barY - u * (story ? 14 : 6);
  const eb = fit(fonts.bold, hd.eyebrow, W - m * 2, u * 2.7);
  const title = fit(fonts.serif, hd.title, W - m * 2, u * 10, u * 5);
  const line1 = fit(fonts.bold, hd.sub || price, W - m * 2, u * 4.2);
  const line2 = fit(fonts.sans, [spec, street].filter(Boolean).join('  ·  '), W - m * 2, u * 2.9);
  const name = fit(fonts.bold, b.name || ' ', W * 0.42, u * 3);
  const right = fit(fonts.sans, contact || ' ', W * 0.46, u * 2.6);
  return (
    <Group>
      <Photo img={p.photo} x={0} y={0} w={W} h={H} matrix={matrix} />
      <Rect x={0} y={H * 0.38} width={W} height={H * 0.62}>
        <LinearGradient start={vec(0, H * 0.38)} end={vec(0, barY)} colors={['rgba(10,12,14,0)', 'rgba(10,12,14,0.82)']} />
      </Rect>
      <Text x={m} y={baseY - u * 21} text={eb.t} font={eb.f} color="#E9C884" />
      <Text x={m} y={baseY - u * 10.5} text={title.t} font={title.f} color="#fff" />
      <Text x={m} y={baseY - u * 3.6} text={line1.t} font={line1.f} color="#fff" />
      <Text x={m} y={baseY + u * 1} text={line2.t} font={line2.f} color="rgba(255,255,255,0.82)" />
      <Rect x={0} y={barY} width={W} height={bar} color={color} />
      <Text x={m} y={barY + bar / 2 + u * 1.1} text={name.t} font={name.f} color="#fff" />
      <Text x={W - m - right.w} y={barY + bar / 2 + u * 0.9} text={right.t} font={right.f} color="rgba(255,255,255,0.88)" />
      {p.enhancedLabel ? <EnhancedTag x={W - u * 4} y={u * 4} u={u} fonts={fonts} text={p.labelText} /> : null}
    </Group>
  );
}
