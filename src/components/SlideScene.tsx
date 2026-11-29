import { Group, LinearGradient, Rect, RoundedRect, SkImage, SkTypeface, Text, vec } from '@shopify/react-native-skia';

import { money, specLine, streetOnly } from '@/lib/format';
import type { Brand, Listing, Slide } from '@/lib/types';
import { EnhancedTag, fit, font, Fonts, Headshot, initialsOf, Photo } from './PostScene';

export type SlideSceneProps = {
  width: number;
  height: number;
  slide: Slide;
  index: number;
  count: number;
  original: SkImage | null;
  edited: SkImage | null;
  headshot?: SkImage | null;
  fonts: Fonts;
  matrix: number[];
  listing: Listing;
  brand: Brand;
  /** Light & color enhancement label (brand setting). */
  enhanceLabel: boolean;
  /** Required label when an AI-edited photo is shown, e.g. "Virtually staged". */
  editLabel?: string;
};

/** Greedy word wrap that shrinks the font until the text fits in maxLines. */
export function wrap(tf: SkTypeface, text: string, maxW: number, size: number, maxLines: number, min = size * 0.55) {
  const paragraphs = (text || '').split('\n');
  let sz = size;
  for (;;) {
    const f = font(tf, sz);
    const lines: string[] = [];
    for (const para of paragraphs) {
      let cur = '';
      for (const w of para.split(/\s+/).filter(Boolean)) {
        const next = cur ? `${cur} ${w}` : w;
        if (f.measureText(next).width <= maxW || !cur) cur = next;
        else {
          lines.push(cur);
          cur = w;
        }
      }
      lines.push(cur);
    }
    const tooWide = lines.some((l) => f.measureText(l).width > maxW);
    if ((lines.length <= maxLines && !tooWide) || sz <= min) {
      const out = lines.slice(0, maxLines);
      if (lines.length > maxLines) out[maxLines - 1] = out[maxLines - 1].replace(/\s*\S*$/, '') + '…';
      return { f, lines: out, lh: sz * 1.18, size: sz };
    }
    sz -= Math.max(1, size * 0.05);
  }
}

function Lines({ w, x, y, color }: { w: ReturnType<typeof wrap>; x: number; y: number; color: string }) {
  return (
    <Group>
      {w.lines.map((ln, i) => (
        <Text key={i} x={x} y={y + i * w.lh} text={ln} font={w.f} color={color} />
      ))}
    </Group>
  );
}

function BrandTag({ brand, fonts, u, x, y }: { brand: Brand; fonts: Fonts; u: number; x: number; y: number }) {
  const t = fit(fonts.bold, brand.name || 'Curbside', u * 40, u * 2.6);
  return (
    <Group>
      <RoundedRect x={x} y={y} width={t.w + u * 4} height={u * 5.4} r={u * 2.7} color={brand.color || '#1F4D3A'} />
      <Text x={x + u * 2} y={y + u * 3.6} text={t.t} font={t.f} color="#fff" />
    </Group>
  );
}

function Counter({ i, n, fonts, u, W }: { i: number; n: number; fonts: Fonts; u: number; W: number }) {
  const t = fit(fonts.bold, `${i + 1}/${n}`, W, u * 2.5);
  return (
    <Group>
      <RoundedRect x={W - u * 4 - t.w - u * 3} y={u * 4} width={t.w + u * 3} height={u * 5} r={u * 2.5} color="rgba(0,0,0,0.45)" />
      <Text x={W - u * 4 - t.w - u * 1.5} y={u * 7.3} text={t.t} font={t.f} color="#fff" />
    </Group>
  );
}

export function SlideScene(p: SlideSceneProps) {
  const { width: W, height: H, slide: s, fonts, brand: b, listing: l, matrix } = p;
  const u = W / 100;
  const color = b.color || '#1F4D3A';
  const m = u * 6;
  const useEdited = !!(s.edited && p.edited);
  const img = useEdited ? p.edited : p.original;
  const label = useEdited && p.editLabel ? p.editLabel : p.enhanceLabel ? 'Enhanced: light & color' : undefined;
  const story = H / W > 1.5;

  if (s.kind === 'cover') {
    const title = wrap(fonts.serif, s.title || '', W - m * 2, u * 12, 3, u * 6);
    const sub = wrap(fonts.bold, s.text || '', W - m * 2, u * 3.6, 2);
    const blockH = title.lines.length * title.lh + sub.lines.length * sub.lh + u * 4;
    const bottom = H - (story ? u * 26 : u * 10);
    const ty = bottom - blockH + title.size;
    return (
      <Group>
        <Photo img={img} x={0} y={0} w={W} h={H} matrix={matrix} />
        <Rect x={0} y={H * 0.35} width={W} height={H * 0.65}>
          <LinearGradient start={vec(0, H * 0.35)} end={vec(0, H)} colors={['rgba(10,12,14,0)', 'rgba(10,12,14,0.85)']} />
        </Rect>
        <Lines w={title} x={m} y={ty} color="#fff" />
        <Lines w={sub} x={m} y={ty + title.lines.length * title.lh + u * 2.5} color="#E9C884" />
        {label ? <EnhancedTag x={W - u * 4} y={u * 4} u={u} fonts={fonts} text={label} /> : null}
      </Group>
    );
  }

  if (s.kind === 'photo') {
    const text = wrap(fonts.bold, s.text || '', W - m * 2, u * 5, 3, u * 3.4);
    const has = !!s.text;
    const bottom = H - (story ? u * 24 : u * 8);
    const ty = bottom - (text.lines.length - 1) * text.lh;
    return (
      <Group>
        <Photo img={img} x={0} y={0} w={W} h={H} matrix={matrix} />
        {has ? (
          <Rect x={0} y={H * 0.55} width={W} height={H * 0.45}>
            <LinearGradient start={vec(0, H * 0.55)} end={vec(0, H)} colors={['rgba(10,12,14,0)', 'rgba(10,12,14,0.75)']} />
          </Rect>
        ) : null}
        {has ? <Lines w={text} x={m} y={ty} color="#fff" /> : null}
        <BrandTag brand={b} fonts={fonts} u={u} x={u * 4} y={u * 4} />
        <Counter i={p.index} n={p.count} fonts={fonts} u={u} W={W} />
        {label ? <EnhancedTag x={W - u * 4} y={u * 11} u={u} fonts={fonts} text={label} /> : null}
      </Group>
    );
  }

  if (s.kind === 'compare') {
    const half = H / 2;
    const labelF = fit(fonts.bold, 'AS IS', W, u * 2.8);
    const stagedT = fit(fonts.bold, (p.editLabel || 'Virtually staged').toUpperCase(), W * 0.6, u * 2.8);
    const note = wrap(fonts.bold, s.text || '', W - m * 2, u * 3.6, 1);
    return (
      <Group>
        <Photo img={p.original} x={0} y={0} w={W} h={half - u * 0.5} matrix={matrix} />
        <Photo img={p.edited ?? p.original} x={0} y={half + u * 0.5} w={W} h={half - u * 0.5} matrix={matrix} />
        <Rect x={0} y={half - u * 0.5} width={W} height={u} color="#fff" />
        <RoundedRect x={u * 4} y={u * 4} width={labelF.w + u * 4} height={u * 5.4} r={u * 2.7} color="rgba(0,0,0,0.55)" />
        <Text x={u * 6} y={u * 7.6} text={labelF.t} font={labelF.f} color="#fff" />
        <RoundedRect x={u * 4} y={half + u * 4} width={stagedT.w + u * 4} height={u * 5.4} r={u * 2.7} color={color} />
        <Text x={u * 6} y={half + u * 7.6} text={stagedT.t} font={stagedT.f} color="#fff" />
        <Counter i={p.index} n={p.count} fonts={fonts} u={u} W={W} />
        {s.text ? (
          <Group>
            <Rect x={0} y={H - u * 14} width={W} height={u * 14}>
              <LinearGradient start={vec(0, H - u * 14)} end={vec(0, H)} colors={['rgba(10,12,14,0)', 'rgba(10,12,14,0.7)']} />
            </Rect>
            <Lines w={note} x={m} y={H - u * 5} color="#fff" />
          </Group>
        ) : null}
      </Group>
    );
  }

  if (s.kind === 'reveal') {
    const eyebrow = fit(fonts.bold, (l.city || 'THE ANSWER').toUpperCase(), W - m * 2, u * 2.8);
    const title = wrap(fonts.serif, s.title || money(l.price), W - m * 2, u * 13, 2, u * 7);
    const text = wrap(fonts.sans, s.text || [specLine(l), streetOnly(l.address)].join('\n'), W - m * 2, u * 4, 6, u * 3);
    const total = title.lines.length * title.lh + u * 6 + text.lines.length * text.lh;
    const y0 = (H - total) / 2 + title.size * 0.6;
    return (
      <Group>
        <Rect x={0} y={0} width={W} height={H} color={color} />
        <Rect x={0} y={0} width={W} height={H}>
          <LinearGradient start={vec(0, 0)} end={vec(W, H)} colors={['rgba(255,255,255,0.08)', 'rgba(0,0,0,0.25)']} />
        </Rect>
        <Text x={m} y={y0 - title.size - u * 2} text={eyebrow.t} font={eyebrow.f} color="#E9C884" />
        <Lines w={title} x={m} y={y0} color="#fff" />
        <Rect x={m} y={y0 + (title.lines.length - 1) * title.lh + u * 3.5} width={u * 12} height={u * 0.6} color="#E9C884" />
        <Lines w={text} x={m} y={y0 + title.lines.length * title.lh + u * 6} color="rgba(255,255,255,0.9)" />
        <Counter i={p.index} n={p.count} fonts={fonts} u={u} W={W} />
      </Group>
    );
  }

  // cta
  const title = wrap(fonts.serif, s.title || 'Want to see it?', W - m * 2, u * 9, 3, u * 5);
  const text = wrap(fonts.sans, s.text || '', W - m * 2, u * 4, 4, u * 3);
  const name = fit(fonts.bold, b.name || ' ', W - m * 2, u * 4);
  const line2 = fit(fonts.sans, [b.brokerage, b.phone].filter(Boolean).join('  ·  ') || ' ', W - m * 2, u * 3);
  const lic = fit(fonts.sans, b.license ? `Lic. ${b.license}` : '', W - m * 2, u * 2.6);
  const cy = H * 0.3;
  return (
    <Group>
      <Rect x={0} y={0} width={W} height={H} color="#F6F4EF" />
      <Headshot img={p.headshot} cx={W / 2} cy={cy} r={u * 12} color={color} initials={initialsOf(b.name)} fonts={fonts} />
      <Group transform={[{ translateX: 0 }]}>
        {title.lines.map((ln, i) => {
          const w = title.f.measureText(ln).width;
          return <Text key={i} x={(W - w) / 2} y={cy + u * 24 + i * title.lh} text={ln} font={title.f} color="#15171A" />;
        })}
        {text.lines.map((ln, i) => {
          const w = text.f.measureText(ln).width;
          return <Text key={'t' + i} x={(W - w) / 2} y={cy + u * 26 + title.lines.length * title.lh + i * text.lh} text={ln} font={text.f} color="#5B6068" />;
        })}
      </Group>
      <Rect x={m} y={H - u * 26} width={W - m * 2} height={1.5} color="#E0DBD1" />
      <Text x={(W - name.w) / 2} y={H - u * 17} text={name.t} font={name.f} color="#15171A" />
      <Text x={(W - line2.w) / 2} y={H - u * 12} text={line2.t} font={line2.f} color="#5B6068" />
      {lic.t ? <Text x={(W - lic.w) / 2} y={H - u * 8} text={lic.t} font={lic.f} color="#9198A1" /> : null}
    </Group>
  );
}
