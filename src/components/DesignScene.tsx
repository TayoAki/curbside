import { BlurMask, Group, Image, LinearGradient, Path, Rect, RoundedRect, Skia, SkFont, SkImage, SkTypeface, Text, vec } from '@shopify/react-native-skia';

import { color, FontKey, Layer, Page } from '@/lib/design';
import type { Brand } from '@/lib/types';

export type DesignFonts = Record<FontKey, SkTypeface>;

type Run = { t: string; it: boolean; w: number; glue?: boolean };
type Line = { runs: Run[]; w: number };
export type TextLayout = { lines: Line[]; lh: number; size: number; height: number };

/** `*word*` switches to the italic face: the editorial "one emphasized word" look. */
const ITALIC_OF: Partial<Record<FontKey, FontKey>> = { display: 'italic', serif: 'italic', italic: 'display' };

/** Advance width (includes spaces and side bearings, unlike measureText's tight bounds). */
export function adv(f: SkFont, text: string) {
  if (!text) return 0;
  const ids = f.getGlyphIDs(text);
  return f.getGlyphWidths(ids).reduce((a, b) => a + b, 0);
}

function measure(f: SkFont, text: string, track: number) {
  return adv(f, text) + track * Math.max(0, [...text].length - 1);
}

/** Shared by the renderer and the editor's hit-testing so boxes always match what's drawn. */
export function layoutText(l: Layer, W: number, fonts: DesignFonts): TextLayout {
  const size = Math.max(4, (l.size ?? 0.05) * W);
  const base = l.font ?? 'sans';
  const fN = Skia.Font(fonts[base], size);
  const fI = Skia.Font(fonts[ITALIC_OF[base] ?? base], size);
  const track = (l.tracking ?? 0) * size;
  const maxW = l.w * W;
  const space = measure(fN, ' ', 0);
  const src = l.upper ? (l.text ?? '').toUpperCase() : l.text ?? '';
  const lines: Line[] = [];
  for (const para of src.split('\n')) {
    // Tokenize into words, tracking italic state across `*` markers.
    // A chunk right after a `*` marker with no leading space glues to the previous word ("*life*," → "life,").
    const words: { t: string; it: boolean; glue: boolean }[] = [];
    let it = false;
    let afterMarker = false;
    let prevEndsSpace = true;
    for (const chunk of para.split(/(\*)/)) {
      if (chunk === '*') { it = !it; afterMarker = true; continue; }
      if (!chunk) continue;
      const glueFirst = afterMarker && !prevEndsSpace && !chunk.startsWith(' ') && words.length > 0;
      chunk.split(/ +/).forEach((w, k) => {
        if (w) words.push({ t: w, it, glue: k === 0 && glueFirst });
      });
      prevEndsSpace = chunk.endsWith(' ');
      afterMarker = false;
    }
    let cur: Run[] = [];
    let curW = 0;
    for (const wd of words) {
      const ww = measure(wd.it ? fI : fN, wd.t, track);
      const gap = cur.length && !wd.glue ? space + track : 0;
      if (cur.length && !wd.glue && curW + gap + ww > maxW) {
        lines.push({ runs: cur, w: curW });
        cur = [];
        curW = 0;
      }
      cur.push({ t: wd.t, it: wd.it, w: ww, glue: wd.glue });
      curW += (cur.length > 1 && !wd.glue ? space + track : 0) + ww;
    }
    lines.push({ runs: cur, w: curW });
  }
  const lh = size * (l.lineHeight ?? 1.2);
  return { lines, lh, size, height: lines.length * lh };
}

export function layerHeight(l: Layer, W: number, fonts: DesignFonts | null) {
  if (l.type !== 'text') return l.h * W;
  if (!fonts) return (l.size ?? 0.05) * W * 1.2;
  return layoutText(l, W, fonts).height;
}

function Glyphs({ text, x, y, f, track, c }: { text: string; x: number; y: number; f: SkFont; track: number; c: string }) {
  if (!track) return <Text x={x} y={y} text={text} font={f} color={c} />;
  let cx = x;
  return (
    <Group>
      {[...text].map((ch, i) => {
        const el = <Text key={i} x={cx} y={y} text={ch} font={f} color={c} />;
        cx += adv(f, ch) + track;
        return el;
      })}
    </Group>
  );
}

function TextLayer({ l, W, fonts, brand }: { l: Layer; W: number; fonts: DesignFonts; brand: Brand }) {
  const lay = layoutText(l, W, fonts);
  const base = l.font ?? 'sans';
  const fN = Skia.Font(fonts[base], lay.size);
  const fI = Skia.Font(fonts[ITALIC_OF[base] ?? base], lay.size);
  const track = (l.tracking ?? 0) * lay.size;
  const space = adv(fN, ' ');
  const x0 = l.x * W;
  const boxW = l.w * W;
  const c = color(l.color, brand);

  const draw = (fill: string) =>
    lay.lines.map((ln, i) => {
      let x = l.align === 'center' ? x0 + (boxW - ln.w) / 2 : l.align === 'right' ? x0 + boxW - ln.w : x0;
      const y = l.y * W + i * lay.lh + lay.lh * 0.78;
      return (
        <Group key={i}>
          {ln.runs.map((r, j) => {
            if (j > 0 && !r.glue) x += space + track;
            const el = <Glyphs key={j} text={r.t} x={x} y={y} f={r.it ? fI : fN} track={track} c={fill} />;
            x += r.w;
            return el;
          })}
        </Group>
      );
    });

  return (
    <Group opacity={l.opacity ?? 1}>
      {l.highlight
        ? lay.lines.map((ln, i) => {
            const padX = lay.size * 0.45, padY = lay.lh * 0.06;
            const lx = l.align === 'center' ? x0 + (boxW - ln.w) / 2 : l.align === 'right' ? x0 + boxW - ln.w : x0;
            return <RoundedRect key={'h' + i} x={lx - padX} y={l.y * W + i * lay.lh + padY} width={ln.w + padX * 2} height={lay.lh - padY * 2} r={lay.size * 0.35} color={color(l.highlight, brand)} />;
          })
        : null}
      {l.shadow ? (
        <Group opacity={0.55}>
          <BlurMask blur={lay.size * 0.12} style="normal" />
          {draw('#000000')}
        </Group>
      ) : null}
      {draw(c)}
    </Group>
  );
}

function archPath(x: number, y: number, w: number, h: number) {
  const r = w / 2;
  return Skia.PathBuilder.Make().moveTo(x, y + h).lineTo(x, y + r).arcToTangent(x, y, x + r, y, r).arcToTangent(x + w, y, x + w, y + r, r).lineTo(x + w, y + h).close().build();
}

function ImageLayer({ l, W, img, brand, fonts }: { l: Layer; W: number; img: SkImage | null | undefined; brand: Brand; fonts: DesignFonts }) {
  const x = l.x * W, y = l.y * W, w = l.w * W, h = l.h * W;
  const clip =
    l.radius === -2 ? archPath(x, y, w, h) : (() => {
      const r = l.radius === -1 ? Math.min(w, h) / 2 : (l.radius ?? 0) * W;
      return Skia.RRectXY(Skia.XYWHRect(x, y, w, h), r, r);
    })();
  if (!img) {
    const f = Skia.Font(fonts.bold, Math.max(8, W * 0.03));
    const label = l.src === 'headshot' ? 'Add headshot' : 'Add photo';
    const tw = f.measureText(label).width;
    return (
      <Group clip={clip} opacity={l.opacity ?? 1}>
        <Rect x={x} y={y} width={w} height={h} color="#D9D2C5" />
        <Text x={x + (w - tw) / 2} y={y + h / 2 + W * 0.01} text={label} font={f} color="#6B6F76" />
      </Group>
    );
  }
  return (
    <Group clip={clip} opacity={l.opacity ?? 1}>
      <Image image={img} x={x} y={y} width={w} height={h} fit="cover" />
      {l.dim ? <Rect x={x} y={y} width={w} height={h} color="#000000" opacity={l.dim} /> : null}
    </Group>
  );
}

function ShapeLayer({ l, W, brand }: { l: Layer; W: number; brand: Brand }) {
  const x = l.x * W, y = l.y * W, w = l.w * W, h = l.h * W;
  const c = color(l.fill, brand);
  if (l.shape === 'gradient') {
    return (
      <Rect x={x} y={y} width={w} height={h} opacity={l.opacity ?? 1}>
        <LinearGradient start={vec(x, y)} end={vec(x, y + h)} colors={[c, color(l.fill2, brand)]} />
      </Rect>
    );
  }
  if (l.shape === 'arrow') {
    const mid = y + h / 2;
    const p = Skia.PathBuilder.Make().moveTo(x, mid).lineTo(x + w, mid).moveTo(x + w - h * 0.9, mid - h * 0.55).lineTo(x + w, mid).lineTo(x + w - h * 0.9, mid + h * 0.55).build();
    return <Path path={p} color={c} style="stroke" strokeWidth={Math.max(1, W * 0.0035)} strokeCap="round" strokeJoin="round" opacity={l.opacity ?? 1} />;
  }
  const r = l.shape === 'circle' ? Math.min(w, h) / 2 : (l.radius ?? 0) * W;
  return (
    <Group opacity={l.opacity ?? 1}>
      {l.fill !== 'none' ? <RoundedRect x={x} y={y} width={w} height={h} r={r} color={c} /> : null}
      {l.stroke ? <RoundedRect x={x} y={y} width={w} height={h} r={r} color={color(l.stroke, brand)} style="stroke" strokeWidth={Math.max(1, W * 0.0028)} /> : null}
    </Group>
  );
}

export function DesignScene({ page, width, height, brand, fonts, images }: { page: Page; width: number; height: number; brand: Brand; fonts: DesignFonts; images: Record<string, SkImage | null> }) {
  const W = width;
  return (
    <Group>
      <Rect x={0} y={0} width={width} height={height} color={color(page.bg, brand)} />
      {page.layers.map((l) =>
        l.type === 'text' ? (
          <TextLayer key={l.id} l={l} W={W} fonts={fonts} brand={brand} />
        ) : l.type === 'image' ? (
          <ImageLayer key={l.id} l={l} W={W} img={l.src ? images[l.src] : null} brand={brand} fonts={fonts} />
        ) : (
          <ShapeLayer key={l.id} l={l} W={W} brand={brand} />
        ),
      )}
    </Group>
  );
}
