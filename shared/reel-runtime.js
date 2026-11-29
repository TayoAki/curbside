// Curbside Reels engine. One composition, two uses:
//   preview: the app's editor plays it live in an iframe (web) or WebView (phone)
//   render:  the server writes the same HTML and HyperFrames renders it to MP4
import { GSAP_JS, PLAYER_JS } from './reel-player.gen.js';

// A spec is plain JSON (scenes, texts, photos, look). The in-page runtime builds the DOM and one
// paused GSAP timeline from it, so every frame is a pure function of time (seek-safe).

export const REEL_W = 1080;
export const REEL_H = 1920;
export const TRANSITION = 0.4;

/** Three looks, built from the most common realtor reel aesthetics (neutral editorial, black and gold luxury, bold modern). */
export const LOOKS = {
  editorial: { name: 'Editorial', ground: '#F3EEE6', ink: '#1F1D1A', soft: '#6E665D', accent: '#8C6A4F', overlay: 'rgba(20,18,15,.38)', display: "'Instrument Serif', Georgia, serif", displayWeight: 400, displayCase: 'none', body: "'Inter', system-ui, sans-serif", track: '0.16em', pace: 1 },
  luxury: { name: 'Luxury', ground: '#0D0D0C', ink: '#F5F1E8', soft: '#B9B2A5', accent: '#C8A96A', overlay: 'rgba(0,0,0,.45)', display: "'Playfair Display', Georgia, serif", displayWeight: 500, displayCase: 'uppercase', body: "'Inter', system-ui, sans-serif", track: '0.3em', pace: 1.2 },
  bold: { name: 'Bold', ground: '#FFFFFF', ink: '#111111', soft: '#555555', accent: '#E4572E', overlay: 'rgba(0,0,0,.30)', display: "'Inter', system-ui, sans-serif", displayWeight: 800, displayCase: 'none', body: "'Inter', system-ui, sans-serif", track: '0.12em', pace: 0.85 },
};

export const GOOGLE_FONTS =
  'https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400;600;800&family=Playfair+Display:ital,wght@0,500;1,500&display=block';

export function reelDuration(spec) {
  return Math.round(spec.scenes.reduce((s, sc) => s + Number(sc.dur || 3), 0) * 100) / 100 + TRANSITION;
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/**
 * The full HTML document.
 *   opts.mode   'preview' | 'render'
 *   opts.gsap   optional { src } to load GSAP from a URL instead of the inlined copy
 *   opts.fontCss  optional @font-face CSS (render uses local files); otherwise Google Fonts
 *   opts.audio    optional { src, volume } (render only; preview plays it in the app)
 */
export function buildReelHtml(spec, opts = {}) {
  const mode = opts.mode || 'preview';
  const dur = reelDuration(spec);
  const gsapTag = opts.gsap?.src ? `<script src="${esc(opts.gsap.src)}"></script>` : `<script>${GSAP_JS}</script>`;
  const fonts = opts.fontCss ? `<style>${opts.fontCss}</style>` : `<link rel="stylesheet" href="${GOOGLE_FONTS}">`;
  const audio = mode === 'render' && opts.audio?.src
    ? `<audio id="music" src="${esc(opts.audio.src)}" data-start="0" data-duration="${dur}" data-volume="${Number(opts.audio.volume ?? 0.8)}" data-fade-out="1"></audio>`
    : '';
  const safeSpec = JSON.stringify(spec).replace(/</g, '\\u003c');
  return `<!doctype html><html lang="en" data-resolution="portrait"><head><meta charset="utf-8">
<meta name="viewport" content="width=${REEL_W}, height=${REEL_H}">
${fonts}${gsapTag}
<style>${CSS}</style></head><body class="${mode}">
<div id="root" data-composition-id="main" data-start="0" data-duration="${dur}" data-width="${REEL_W}" data-height="${REEL_H}"></div>
${audio}
<script>window.__SPEC=${safeSpec};window.__MODE=${JSON.stringify(mode)};</script>
<script>${PLAYER_JS}</script>
</body></html>`;
}

const CSS = `
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${REEL_W}px;height:${REEL_H}px;overflow:hidden;background:#000}
body.preview{transform-origin:0 0}
#root{position:relative;width:${REEL_W}px;height:${REEL_H}px;overflow:hidden;background:var(--ground);font-family:var(--body);color:var(--ink)}
.scene{position:absolute;inset:0;opacity:0;overflow:hidden;background:var(--ground)}
.ph{position:absolute;inset:-2%;will-change:transform}
.ph img{width:100%;height:100%;object-fit:cover;display:block}
.shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.10) 0%,rgba(0,0,0,0) 30%,var(--overlay) 70%,rgba(0,0,0,.62) 100%)}
.shade.full{background:var(--overlay)}
.shade.top{background:linear-gradient(180deg,rgba(0,0,0,.55) 0%,rgba(0,0,0,.15) 45%,rgba(0,0,0,0) 60%)}
.txt{position:absolute;left:84px;right:84px}
.kicker{font:600 30px/1.2 var(--body);letter-spacing:var(--track);text-transform:uppercase}
.title{font-family:var(--display);font-weight:var(--dw);text-transform:var(--dc);line-height:1.02;letter-spacing:-.01em}
.title em{font-style:italic;color:var(--accent)}
.light{color:#fff}.light .title em{color:#fff}
.lux .title{letter-spacing:.04em}
.sub{font:400 44px/1.35 var(--body)}
.w{display:inline-block;white-space:pre}
.chip{display:inline-block;padding:16px 28px;border-radius:999px;background:rgba(255,255,255,.92);color:#111;font:600 30px/1 var(--body);letter-spacing:.06em;text-transform:uppercase}
.chips{display:flex;flex-wrap:wrap;gap:18px}
.price{font-family:var(--display);font-weight:var(--dw);font-size:150px;line-height:1}
.rule{height:3px;width:120px;background:var(--accent);transform-origin:0 50%}
.item{display:flex;gap:30px;align-items:flex-start;margin:0 0 40px}
.num{flex:0 0 auto;width:86px;height:86px;border-radius:50%;background:var(--accent);color:#fff;display:flex;align-items:center;justify-content:center;font:800 40px/1 var(--body)}
.itxt{font:500 54px/1.25 var(--body)}
.stamp{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);padding:26px 56px;border:10px solid #fff;color:#fff;font:800 120px/1 var(--body);letter-spacing:.08em;text-transform:uppercase;white-space:nowrap}
.lux .stamp{border-color:var(--accent);color:var(--accent);font-family:var(--display);font-weight:500}
.q{font-family:var(--display);font-size:160px;line-height:.6;color:var(--accent)}
.label{position:absolute;padding:12px 22px;border-radius:999px;background:rgba(0,0,0,.62);color:#fff;font:600 26px/1 var(--body);letter-spacing:.08em;text-transform:uppercase}
.ai{position:absolute;right:40px;bottom:330px;padding:10px 18px;border-radius:8px;background:rgba(0,0,0,.66);color:#fff;font:600 24px/1 var(--body);z-index:50}
.split{position:absolute;top:0;bottom:0;width:6px;background:#fff;box-shadow:0 0 30px rgba(0,0,0,.4)}
.card{position:absolute;left:70px;right:70px;padding:64px 56px;border-radius:36px;background:var(--ground);color:var(--ink);text-align:center}
.lux .card{border:2px solid var(--accent)}
.av{width:240px;height:240px;border-radius:50%;object-fit:cover;margin:0 auto 34px;display:block;background:var(--accent)}
.avi{width:240px;height:240px;border-radius:50%;margin:0 auto 34px;background:var(--accent);color:#fff;display:flex;align-items:center;justify-content:center;font:600 90px/1 var(--display)}
.fine{font:400 26px/1.4 var(--body);color:var(--soft)}
.big{font-family:var(--display);font-weight:var(--dw);font-size:170px;line-height:1;color:var(--accent)}
.stat{margin:0 0 56px}
.statk{font:600 32px/1.2 var(--body);letter-spacing:.1em;text-transform:uppercase;color:var(--soft)}
.brand{position:absolute;left:84px;top:110px;font:600 24px/1 var(--body);letter-spacing:.2em;text-transform:uppercase;opacity:.9;z-index:40}
.bar{position:absolute;left:0;right:0;height:10px;bottom:0;background:var(--accent);transform-origin:0 50%;z-index:41}
`;

