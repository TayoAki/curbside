// Reel rendering: the app's composition (shared/reel-runtime.js) rendered to MP4 by HyperFrames
// (open source, Apache-2.0) with headless Chrome + FFmpeg on this server.
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { copyFile, mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { buildReelHtml, LOOKS, reelDuration } from '../../shared/reel-runtime.js';

const require = createRequire(import.meta.url);
const ROOT = process.env.REEL_DIR || path.join(tmpdir(), 'curbside-reels');
const WORKERS = Math.max(1, Number(process.env.REEL_WORKERS || 1));
const KEEP_MS = 48 * 3600_000;
const HF_BIN = path.join(path.dirname(require.resolve('hyperframes/package.json')), 'bin', 'hyperframes.mjs');
const MAX_SECONDS = 90;

const FONTS = [
  ['Inter', 400, 'normal', '@fontsource/inter/files/inter-latin-400-normal.woff2'],
  ['Inter', 600, 'normal', '@fontsource/inter/files/inter-latin-600-normal.woff2'],
  ['Inter', 800, 'normal', '@fontsource/inter/files/inter-latin-800-normal.woff2'],
  ['Instrument Serif', 400, 'normal', '@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2'],
  ['Instrument Serif', 400, 'italic', '@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2'],
  ['Playfair Display', 500, 'normal', '@fontsource/playfair-display/files/playfair-display-latin-500-normal.woff2'],
  ['Playfair Display', 500, 'italic', '@fontsource/playfair-display/files/playfair-display-latin-500-italic.woff2'],
];

const jobs = new Map(); // id -> { id, user, status, pct, error, created, file }
const queue = [];
let running = 0;

const sanitizeLook = (l) => {
  const base = LOOKS[l?.id] || LOOKS.editorial;
  return { ...base, id: LOOKS[l?.id] ? l.id : 'editorial' };
};

async function writeDataUrl(dir, name, dataUrl, allow) {
  const m = /^data:([a-z]+\/[a-z0-9.+-]+);base64,(.+)$/i.exec(String(dataUrl || ''));
  if (!m || !allow.test(m[1])) return undefined;
  const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac', 'audio/wav': 'wav', 'audio/x-wav': 'wav' }[m[1].toLowerCase()];
  if (!ext) return undefined;
  const file = `${name}.${ext}`;
  await writeFile(path.join(dir, file), Buffer.from(m[2], 'base64'));
  return file;
}

const str = (v, n) => (v == null ? undefined : String(v).slice(0, n));

/** Validates the client's spec and writes its media to disk. Returns the composition HTML. */
async function prepare(dir, body) {
  const s = body.spec || {};
  const scenes = (Array.isArray(s.scenes) ? s.scenes : []).slice(0, 30);
  if (!scenes.length) throw Object.assign(new Error('Add at least one scene.'), { status: 400 });
  await mkdir(path.join(dir, 'media'), { recursive: true });
  await mkdir(path.join(dir, 'fonts'), { recursive: true });
  const IMG = /^image\/(jpeg|png|webp)$/i;
  const clean = [];
  for (let i = 0; i < scenes.length; i++) {
    const sc = scenes[i];
    const dur = Math.min(12, Math.max(0.6, Number(sc.dur) || 3));
    const photo = sc.photo ? await writeDataUrl(path.join(dir, 'media'), `p${i}a`, sc.photo, IMG) : undefined;
    const photo2 = sc.photo2 ? await writeDataUrl(path.join(dir, 'media'), `p${i}b`, sc.photo2, IMG) : undefined;
    clean.push({
      kind: str(sc.kind, 20), dur, photo: photo && `media/${photo}`, photo2: photo2 && `media/${photo2}`,
      kicker: str(sc.kicker, 120), title: str(sc.title, 200), sub: str(sc.sub, 300), label: str(sc.label, 80),
      items: Array.isArray(sc.items) ? sc.items.slice(0, 8).map((x) => String(x).slice(0, 140)) : undefined,
      motion: str(sc.motion, 10), transition: str(sc.transition, 10), edited: str(sc.edited, 40), align: str(sc.align, 10),
    });
  }
  const b = s.brand || {};
  const head = b.headshot ? await writeDataUrl(path.join(dir, 'media'), 'headshot', b.headshot, IMG) : undefined;
  const spec = {
    look: sanitizeLook(s.look), accent: /^#[0-9a-f]{6}$/i.test(s.accent || '') ? s.accent : undefined, watermark: s.watermark,
    brand: { name: str(b.name, 80), brokerage: str(b.brokerage, 80), license: str(b.license, 40), phone: str(b.phone, 40), email: str(b.email, 80), headshot: head && `media/${head}` },
    scenes: clean,
  };
  if (reelDuration(spec) > MAX_SECONDS) throw Object.assign(new Error(`Keep reels under ${MAX_SECONDS} seconds.`), { status: 400 });
  let fontCss = '';
  for (const [fam, w, style, rel] of FONTS) {
    const file = path.basename(rel);
    await copyFile(require.resolve(rel), path.join(dir, 'fonts', file));
    fontCss += `@font-face{font-family:'${fam}';font-weight:${w};font-style:${style};font-display:block;src:url(fonts/${file}) format('woff2')}`;
  }
  const audioFile = body.audio ? await writeDataUrl(path.join(dir, 'media'), 'music', body.audio, /^audio\//i) : undefined;
  const html = buildReelHtml(spec, { mode: 'render', fontCss, audio: audioFile ? { src: `media/${audioFile}`, volume: 0.8 } : undefined });
  await writeFile(path.join(dir, 'index.html'), html);
  return spec;
}

function runRender(job) {
  return new Promise((resolve, reject) => {
    const env = { ...process.env, HYPERFRAMES_NO_TELEMETRY: '1', DO_NOT_TRACK: '1' };
    if (process.env.REEL_CHROME) env.PUPPETEER_EXECUTABLE_PATH = process.env.REEL_CHROME;
    const p = spawn(process.execPath, [HF_BIN, 'render', '-o', 'out.mp4', '-q', process.env.REEL_QUALITY || 'standard', '-f', '30', '-w', String(process.env.REEL_RENDER_WORKERS || 2)], { cwd: job.dir, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let tail = '';
    const onData = (d) => {
      const s = d.toString();
      tail = (tail + s).slice(-4000);
      for (const m of s.matchAll(/@hf-progress (\{.*\})/g)) {
        try { job.pct = Math.max(job.pct, Math.round(JSON.parse(m[1]).pct || 0)); } catch {}
      }
    };
    p.stdout.on('data', onData);
    p.stderr.on('data', onData);
    const timer = setTimeout(() => p.kill('SIGKILL'), 10 * 60_000);
    p.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0 && existsSync(path.join(job.dir, 'out.mp4'))) resolve();
      else reject(new Error(`Render failed (${code}). ${tail.split('\n').filter((l) => /error|fail/i.test(l)).slice(-2).join(' ').slice(0, 300)}`));
    });
  });
}

async function pump() {
  while (running < WORKERS && queue.length) {
    const job = queue.shift();
    running++;
    job.status = 'rendering';
    runRender(job)
      .then(async () => {
        job.status = 'done';
        job.pct = 100;
        job.bytes = (await stat(path.join(job.dir, 'out.mp4'))).size;
      })
      .catch((e) => {
        job.status = 'error';
        job.error = e.message;
        console.error('reel render', job.id, e.message);
      })
      .finally(() => {
        running--;
        pump();
      });
  }
}

export async function startRender(userId, body) {
  const mine = [...jobs.values()].filter((j) => j.user === userId && (j.status === 'queued' || j.status === 'rendering'));
  if (mine.length >= 2) throw Object.assign(new Error('You already have reels rendering. Try again when they finish.'), { status: 429 });
  const id = randomUUID();
  const dir = path.join(ROOT, id);
  await mkdir(dir, { recursive: true });
  try {
    await prepare(dir, body);
  } catch (e) {
    await rm(dir, { recursive: true, force: true });
    throw e;
  }
  const job = { id, user: userId, status: 'queued', pct: 0, created: Date.now(), dir, name: str(body.name, 80) || 'reel' };
  jobs.set(id, job);
  queue.push(job);
  pump();
  return publicJob(job);
}

export const publicJob = (j, base = '') => ({ id: j.id, status: j.status, pct: j.pct, error: j.error, bytes: j.bytes, position: j.status === 'queued' ? queue.indexOf(j) + 1 : 0, url: j.status === 'done' ? `${base}/r/${j.id}.mp4` : null });
export const getJob = (id) => jobs.get(id);
export const jobFile = (id) => {
  const j = jobs.get(id);
  if (j) return j.status === 'done' ? path.join(j.dir, 'out.mp4') : null;
  // Survives a restart: finished renders stay on disk for 48 hours.
  const f = path.join(ROOT, id, 'out.mp4');
  return existsSync(f) ? f : null;
};
export const streamFile = (file) => createReadStream(file);

// Clean up old renders every hour.
setInterval(async () => {
  const now = Date.now();
  for (const [id, j] of jobs) if (now - j.created > KEEP_MS) { jobs.delete(id); rm(j.dir, { recursive: true, force: true }).catch(() => {}); }
  try {
    for (const d of await readdir(ROOT)) if (!jobs.has(d)) { const s = await stat(path.join(ROOT, d)); if (now - s.mtimeMs > KEEP_MS) await rm(path.join(ROOT, d), { recursive: true, force: true }); }
  } catch {}
}, 3600_000).unref();
