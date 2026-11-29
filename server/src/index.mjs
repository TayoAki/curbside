// Curbside API: accounts (Better Auth), lead pages + link in bio, leads inbox, AI strategist, AI photo/caption routes.
//
//   node src/index.mjs            (PGlite in ./.data locally; DATABASE_URL on Railway)
//
// Secrets live in environment variables only: OPENAI_API_KEY, BETTER_AUTH_SECRET, RESEND_API_KEY.
import { randomUUID } from 'node:crypto';

import { serve } from '@hono/node-server';
import { getConnInfo } from '@hono/node-server/conninfo';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { sql } from 'kysely';

import { aiOn, caption, carousel, editPhoto, IMAGE_MODEL, learnVoice, limited, PROVIDER, TEXT_MODEL } from './ai.mjs';
import { auth, PUBLIC_URL, sessionFrom } from './auth.mjs';
import { db } from './db.mjs';
import { bioPage, guideHtml, landingPage, LEAD_PRIVACY, simplePage, thanksPage } from './html.mjs';
import * as cloud from './cloud.mjs';
import { authUrl, deleteInstagram, finishAuth, igOn, insightsFor, insightsOn, strategistSummary, syncInstagram } from './instagram.mjs';
import { defaultPage, MAGNET_KINDS, MAGNETS } from './magnets.mjs';
import { migrate } from './migrate.mjs';
import { getJob, jobFile, publicJob, startRender } from './reels.mjs';
import * as social from './outstand.mjs';
import { monthReport, weekPlan } from './strategy.mjs';
import { statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';

const PORT = Number(process.env.PORT || 8787);
const APP_KEY = process.env.APP_KEY || '';
const WEB_ORIGINS = (process.env.WEB_ORIGINS || 'http://localhost:8081,http://localhost:8090').split(',').map((s) => s.trim());
const RESERVED = new Set(['api', 'v1', 'i', 'h', 'health', 'privacy', 'terms', 'support', 'admin', 'login', 'signup', 'app', 'www', 'curbside', 'help', 'about', 'static', 'assets', 'favicon.ico', 'robots.txt']);
const HANDLE = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/;
const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?$/;
const MAX_IMAGE = 900_000; // data URL chars (~650 KB jpeg)

if (process.env.NODE_ENV === 'production' && !process.env.PUBLIC_URL) console.warn('PUBLIC_URL is not set: lead page links will point at localhost.');
if (process.env.RUN_MIGRATIONS !== 'false') await migrate();

const app = new Hono();
const ip = (c) => (c.req.header('x-forwarded-for') || '').split(',')[0].trim() || getConnInfo(c).remote.address || '?';
const bad = (c, msg, code = 400) => c.json({ error: msg }, code);
const now = () => new Date().toISOString();

app.use('*', secureHeaders({ crossOriginResourcePolicy: 'cross-origin', contentSecurityPolicy: false }));
app.use('/api/*', cors({
  origin: (o) => (WEB_ORIGINS.includes(o) ? o : null),
  credentials: true,
  allowHeaders: ['content-type', 'authorization', 'x-curbside-key'],
  allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  exposeHeaders: ['set-auth-token'],
}));
app.use('/v1/*', cors({ origin: (o) => (WEB_ORIGINS.includes(o) ? o : null), allowHeaders: ['content-type', 'authorization', 'x-curbside-key'], allowMethods: ['POST', 'OPTIONS'] }));
app.use('/health', cors({ origin: '*', allowMethods: ['GET'] })); // public status for the web app's status bar

app.get('/health', (c) => c.json({ ok: true, ai: aiOn, instagram: insightsOn, posting: social.outstandOn, storage: cloud.storage, aiProvider: PROVIDER, imageModel: IMAGE_MODEL, textModel: TEXT_MODEL }));

// ---------- auth ----------
app.on(['GET', 'POST'], '/api/auth/*', (c) => auth.handler(c.req.raw));

const requireUser = async (c, next) => {
  const s = await sessionFrom(c.req.raw);
  if (!s?.user) return bad(c, 'Sign in first', 401);
  c.set('user', s.user);
  await next();
};

// ---------- profile ----------
const PROFILE_FIELDS = ['name', 'brokerage', 'phone', 'email', 'license', 'market', 'color', 'bio'];
const publicProfile = (p) => p && ({ ...p, headshot: undefined, hasHeadshot: Boolean(p.headshot), url: `${PUBLIC_URL}/${p.handle}` });

app.get('/api/me', requireUser, async (c) => {
  const u = c.get('user');
  const p = await db.selectFrom('profiles').selectAll().where('user_id', '=', u.id).executeTakeFirst();
  return c.json({ user: { id: u.id, email: u.email, name: u.name }, profile: publicProfile(p) || null, base: PUBLIC_URL });
});

app.get('/api/handle/:h', requireUser, async (c) => {
  const h = c.req.param('h').toLowerCase();
  if (!HANDLE.test(h) || RESERVED.has(h)) return c.json({ available: false, reason: 'Use 3-30 letters, numbers or dashes.' });
  const row = await db.selectFrom('profiles').select('user_id').where('handle', '=', h).executeTakeFirst();
  return c.json({ available: !row || row.user_id === c.get('user').id });
});

app.put('/api/profile', requireUser, bodyLimit({ maxSize: 2_000_000 }), async (c) => {
  const u = c.get('user');
  const b = await c.req.json().catch(() => ({}));
  const handle = String(b.handle || '').toLowerCase().trim();
  if (!HANDLE.test(handle) || RESERVED.has(handle)) return bad(c, 'Pick a link name with 3-30 letters, numbers or dashes.');
  const taken = await db.selectFrom('profiles').select('user_id').where('handle', '=', handle).executeTakeFirst();
  if (taken && taken.user_id !== u.id) return bad(c, 'That link name is taken.', 409);
  const row = { user_id: u.id, handle, updated_at: now() };
  for (const k of PROFILE_FIELDS) row[k] = b[k] == null ? null : String(b[k]).slice(0, k === 'bio' ? 300 : 120);
  if (row.color && !/^#[0-9a-f]{6}$/i.test(row.color)) row.color = null;
  row.links = JSON.stringify((Array.isArray(b.links) ? b.links : []).slice(0, 8).filter((l) => /^https?:\/\//.test(l?.url || '')).map((l) => ({ title: String(l.title || '').slice(0, 60), url: String(l.url).slice(0, 300) })));
  if (typeof b.headshot === 'string') {
    if (b.headshot && (!b.headshot.startsWith('data:image/') || b.headshot.length > MAX_IMAGE)) return bad(c, 'Headshot must be a small image.');
    row.headshot = b.headshot || null;
  }
  await db.insertInto('profiles').values(row).onConflict((oc) => oc.column('user_id').doUpdateSet(row)).execute();
  const p = await db.selectFrom('profiles').selectAll().where('user_id', '=', u.id).executeTakeFirst();
  return c.json({ profile: publicProfile(p) });
});

// ---------- pages ----------
app.get('/api/magnets', (c) => c.json({ magnets: MAGNET_KINDS.map((k) => ({ kind: k, label: MAGNETS[k].label, title: MAGNETS[k].title, subtitle: MAGNETS[k].subtitle })) }));

const pageOut = (pg, handle) => ({ ...pg, image: undefined, has_image: Boolean(pg.image), url: handle ? `${PUBLIC_URL}/${handle}/${pg.slug}` : null });
const myProfile = (uid) => db.selectFrom('profiles').selectAll().where('user_id', '=', uid).executeTakeFirst();

app.get('/api/pages', requireUser, async (c) => {
  const u = c.get('user');
  const prof = await myProfile(u.id);
  const pages = await db.selectFrom('pages').selectAll().where('user_id', '=', u.id).orderBy('created_at', 'desc').execute();
  const counts = await db.selectFrom('leads').select(['page_id', sql`count(*)::int`.as('n')]).where('user_id', '=', u.id).groupBy('page_id').execute();
  const n = Object.fromEntries(counts.map((r) => [r.page_id, r.n]));
  return c.json({ pages: pages.map((p) => ({ ...pageOut(p, prof?.handle), leads: n[p.id] || 0 })) });
});

async function uniqueSlug(uid, slug, exceptId) {
  let s = slug;
  for (let i = 2; i < 50; i++) {
    const hit = await db.selectFrom('pages').select('id').where('user_id', '=', uid).where('slug', '=', s).executeTakeFirst();
    if (!hit || hit.id === exceptId) return s;
    s = `${slug.slice(0, 44)}-${i}`;
  }
  return `${slug.slice(0, 40)}-${Date.now() % 10000}`;
}

function sanitizeContent(content, kind) {
  const base = defaultPage(kind)?.content || {};
  const c = typeof content === 'object' && content ? content : {};
  const str = (v, n) => String(v ?? '').slice(0, n);
  const out = {
    bullets: (Array.isArray(c.bullets) ? c.bullets : base.bullets || []).slice(0, 6).map((x) => str(x, 140)),
    button: str(c.button || base.button || 'Send', 40),
    fields: (Array.isArray(c.fields) ? c.fields : base.fields || ['name', 'email']).filter((f) => ['name', 'email', 'phone', 'address'].includes(f)),
    questions: (Array.isArray(c.questions) ? c.questions : base.questions || []).slice(0, 8).map((q) => ({
      id: str(q.id, 30).replace(/[^a-z0-9_]/gi, '') || 'q', label: str(q.label, 120), type: q.type === 'text' ? 'text' : undefined,
      options: Array.isArray(q.options) ? q.options.slice(0, 6).map((o) => str(o, 60)) : undefined,
    })),
    thanks: str(c.thanks ?? base.thanks, 400),
    guide: (Array.isArray(c.guide) ? c.guide : base.guide || []).slice(0, 10).map((s) => ({ h: str(s.h, 80), items: (s.items || []).slice(0, 12).map((i) => str(i, 300)) })),
    local: (Array.isArray(c.local) ? c.local : []).slice(0, 12).map((x) => ({ name: str(x.name, 80), note: str(x.note, 200) })),
  };
  if (!out.fields.includes('email')) out.fields.unshift('email');
  if (c.listing && typeof c.listing === 'object') {
    const l = c.listing;
    out.listing = { address: str(l.address, 120), city: str(l.city, 80), price: Number(l.price) || 0, beds: Number(l.beds) || 0, baths: Number(l.baths) || 0, sqft: Number(l.sqft) || 0, highlights: (l.highlights || []).slice(0, 6).map((h) => str(h, 120)), openHouse: l.openHouse ? str(l.openHouse, 80) : undefined };
  }
  return out;
}

app.post('/api/pages', requireUser, bodyLimit({ maxSize: 2_000_000 }), async (c) => {
  const u = c.get('user');
  const b = await c.req.json().catch(() => ({}));
  if (!MAGNETS[b.kind]) return bad(c, 'Unknown page type');
  const prof = await myProfile(u.id);
  if (!prof) return bad(c, 'Pick your link name first.', 409);
  const d = defaultPage(b.kind, prof, b.listing);
  const slug = await uniqueSlug(u.id, SLUG.test(b.slug || '') ? b.slug : d.slug);
  if (b.image && (typeof b.image !== 'string' || !b.image.startsWith('data:image/') || b.image.length > MAX_IMAGE)) return bad(c, 'Image too large');
  const row = {
    id: randomUUID(), user_id: u.id, slug, kind: b.kind, title: String(b.title || d.title).slice(0, 120), subtitle: String(b.subtitle ?? d.subtitle).slice(0, 200),
    content: JSON.stringify(sanitizeContent({ ...d.content, ...(b.content || {}), listing: d.content.listing }, b.kind)), image: b.image || null, active: true,
  };
  await db.insertInto('pages').values(row).execute();
  const pg = await db.selectFrom('pages').selectAll().where('id', '=', row.id).executeTakeFirst();
  return c.json({ page: { ...pageOut(pg, prof.handle), leads: 0 } });
});

app.put('/api/pages/:id', requireUser, bodyLimit({ maxSize: 2_000_000 }), async (c) => {
  const u = c.get('user');
  const pg = await db.selectFrom('pages').selectAll().where('id', '=', c.req.param('id')).where('user_id', '=', u.id).executeTakeFirst();
  if (!pg) return bad(c, 'Not found', 404);
  const b = await c.req.json().catch(() => ({}));
  const upd = { updated_at: now() };
  if (b.title != null) upd.title = String(b.title).slice(0, 120);
  if (b.subtitle != null) upd.subtitle = String(b.subtitle).slice(0, 200);
  if (b.active != null) upd.active = Boolean(b.active);
  if (b.slug != null) {
    const s = String(b.slug).toLowerCase();
    if (!SLUG.test(s)) return bad(c, 'Use letters, numbers and dashes for the page link.');
    upd.slug = await uniqueSlug(u.id, s, pg.id);
  }
  if (b.content) upd.content = JSON.stringify(sanitizeContent({ ...b.content, listing: b.content.listing ?? pg.content?.listing }, pg.kind));
  if (b.image !== undefined) {
    if (b.image && (typeof b.image !== 'string' || !b.image.startsWith('data:image/') || b.image.length > MAX_IMAGE)) return bad(c, 'Image too large');
    upd.image = b.image || null;
  }
  await db.updateTable('pages').set(upd).where('id', '=', pg.id).execute();
  const prof = await myProfile(u.id);
  const out = await db.selectFrom('pages').selectAll().where('id', '=', pg.id).executeTakeFirst();
  return c.json({ page: pageOut(out, prof?.handle) });
});

app.delete('/api/pages/:id', requireUser, async (c) => {
  await db.deleteFrom('pages').where('id', '=', c.req.param('id')).where('user_id', '=', c.get('user').id).execute();
  return c.json({ ok: true });
});

// ---------- leads ----------
const leadOut = (l) => ({ ...l, answers: l.answers || {} });
app.get('/api/leads', requireUser, async (c) => {
  const rows = await db.selectFrom('leads').leftJoin('pages', 'pages.id', 'leads.page_id')
    .select(['leads.id', 'leads.page_id', 'leads.name', 'leads.email', 'leads.phone', 'leads.message', 'leads.answers', 'leads.status', 'leads.notes', 'leads.consent', 'leads.created_at', 'pages.title as page_title', 'pages.kind as page_kind'])
    .where('leads.user_id', '=', c.get('user').id).orderBy('leads.created_at', 'desc').limit(500).execute();
  return c.json({ leads: rows.map(leadOut) });
});

app.patch('/api/leads/:id', requireUser, async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const upd = {};
  if (['new', 'contacted', 'nurture', 'client', 'closed'].includes(b.status)) upd.status = b.status;
  if (b.notes != null) upd.notes = String(b.notes).slice(0, 2000);
  if (!Object.keys(upd).length) return bad(c, 'Nothing to update');
  await db.updateTable('leads').set(upd).where('id', '=', c.req.param('id')).where('user_id', '=', c.get('user').id).execute();
  return c.json({ ok: true });
});

app.delete('/api/leads/:id', requireUser, async (c) => {
  await db.deleteFrom('leads').where('id', '=', c.req.param('id')).where('user_id', '=', c.get('user').id).execute();
  return c.json({ ok: true });
});

const csvCell = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // block spreadsheet formula injection
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
app.get('/api/leads.csv', requireUser, async (c) => {
  const rows = await db.selectFrom('leads').leftJoin('pages', 'pages.id', 'leads.page_id')
    .select(['leads.created_at', 'leads.name', 'leads.email', 'leads.phone', 'leads.status', 'leads.answers', 'leads.notes', 'pages.title as page'])
    .where('leads.user_id', '=', c.get('user').id).orderBy('leads.created_at', 'desc').execute();
  const keys = [...new Set(rows.flatMap((r) => Object.keys(r.answers || {})))];
  const head = ['Date', 'Name', 'Email', 'Phone', 'Status', 'Page', ...keys, 'Notes'];
  const lines = [head.map(csvCell).join(','), ...rows.map((r) => [new Date(r.created_at).toISOString().slice(0, 10), r.name, r.email, r.phone, r.status, r.page, ...keys.map((k) => r.answers?.[k]), r.notes].map(csvCell).join(','))];
  return c.body(lines.join('\n'), 200, { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="curbside-leads.csv"' });
});

// ---------- strategist ----------
async function leadSummary(uid) {
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const rows = await db.selectFrom('leads').leftJoin('pages', 'pages.id', 'leads.page_id')
    .select(['pages.title as page', sql`count(*)::int`.as('n')]).where('leads.user_id', '=', uid).where('leads.created_at', '>=', since).groupBy('pages.title').execute();
  const pages = await db.selectFrom('pages').select(['title', 'kind', 'views', 'active']).where('user_id', '=', uid).execute();
  return { last30days: Object.fromEntries(rows.map((r) => [r.page || 'deleted page', r.n])), pages };
}

async function cached(uid, kind, period, refresh, make) {
  if (!refresh) {
    const hit = await db.selectFrom('strategy').select('data').where('user_id', '=', uid).where('kind', '=', kind).where('period', '=', period).executeTakeFirst();
    if (hit) return { ...hit.data, cached: true };
  }
  const data = await make();
  const row = { user_id: uid, kind, period, data: JSON.stringify(data), created_at: now() };
  await db.insertInto('strategy').values(row).onConflict((oc) => oc.columns(['user_id', 'kind', 'period']).doUpdateSet({ data: row.data, created_at: row.created_at })).execute();
  return data;
}

app.post('/api/strategy/week', requireUser, bodyLimit({ maxSize: 400_000 }), async (c) => {
  const u = c.get('user');
  if (limited(u.id, 'strategy')) return bad(c, 'Too many plans this hour. Try again later.', 429);
  const b = await c.req.json().catch(() => ({}));
  const s = await leadSummary(u.id);
  try {
    const instagram = strategistSummary(await insightsFor(u.id));
    return c.json(await cached(u.id, 'week', String(b.weekStart), b.refresh, () => weekPlan({ ...b, leads: s.last30days, pages: s.pages, instagram })));
  } catch (e) {
    console.error('strategy/week', e.message);
    return bad(c, e.status ? e.message : 'The strategist had a problem. Try again.', e.status || 502);
  }
});

app.post('/api/strategy/month', requireUser, bodyLimit({ maxSize: 400_000 }), async (c) => {
  const u = c.get('user');
  if (limited(u.id, 'strategy')) return bad(c, 'Too many requests this hour. Try again later.', 429);
  const b = await c.req.json().catch(() => ({}));
  const s = await leadSummary(u.id);
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const leadsMonth = await db.selectFrom('leads').select(sql`count(*)::int`.as('n')).where('user_id', '=', u.id).where('created_at', '>=', since).executeTakeFirst();
  const ins = await insightsFor(u.id);
  const numbers = { ...(b.numbers || {}), leads: leadsMonth?.n || 0, leadsByPage: s.last30days };
  if (ins.connected) numbers.instagram = { followers: ins.account.followers, followersDelta30: ins.account.followersDelta30, ...ins.totals };
  try {
    const report = await cached(u.id, 'month', String(b.month), b.refresh, () => monthReport({ ...b, numbers, leads: s.last30days, pages: s.pages, instagram: strategistSummary(ins) }));
    return c.json({ ...report, numbers });
  } catch (e) {
    console.error('strategy/month', e.message);
    return c.json({ numbers, error: e.status ? e.message : 'The strategist had a problem.' }, e.status || 502);
  }
});

app.get('/api/stats', requireUser, async (c) => {
  const s = await leadSummary(c.get('user').id);
  return c.json(s);
});

// ---------- Instagram analytics ----------
const okReturn = (r) => typeof r === 'string' && (r.startsWith('curbside://') || WEB_ORIGINS.some((o) => r === o || r.startsWith(o + '/')));
const withParams = (u, p) => `${u}${u.includes('?') ? '&' : '?'}${new URLSearchParams(p)}`;

app.get('/api/instagram/connect', requireUser, (c) => {
  if (!igOn) return bad(c, 'Instagram is not set up on this server yet.', 503);
  const ret = c.req.query('ret') || 'curbside://instagram';
  if (!okReturn(ret)) return bad(c, 'Bad return address');
  return c.json({ url: authUrl(c.get('user').id, ret, PUBLIC_URL) });
});

app.get('/instagram/callback', async (c) => {
  const q = c.req.query();
  let ret = 'curbside://instagram';
  try {
    if (q.error) throw new Error(q.error_description || 'Instagram connection was cancelled.');
    const r = await finishAuth({ code: q.code, state: q.state, publicUrl: PUBLIC_URL });
    if (okReturn(r.ret)) ret = r.ret;
    syncInstagram(r.uid).catch((e) => console.error('ig first sync', e.message));
    return c.redirect(withParams(ret, { instagram: 'connected' }));
  } catch (e) {
    console.error('ig callback', e.message);
    return html(c, simplePage('Couldn’t connect Instagram', `${e.message}\n\nYou can close this window and try again from Curbside.`, PUBLIC_URL), 400);
  }
});

const syncing = new Set();
app.get('/api/insights', requireUser, async (c) => {
  const u = c.get('user');
  const ins = await insightsFor(u.id);
  const stale = ins.connected && (!ins.account.lastSync || Date.now() - new Date(ins.account.lastSync).getTime() > 6 * 3600_000);
  if (stale && !syncing.has(u.id)) {
    syncing.add(u.id);
    syncInstagram(u.id).catch(() => {}).finally(() => syncing.delete(u.id));
  }
  return c.json({ ...ins, syncing: syncing.has(u.id) });
});

app.post('/api/instagram/sync', requireUser, bodyLimit({ maxSize: 300_000 }), async (c) => {
  const u = c.get('user');
  if (limited(u.id, 'strategy')) return bad(c, 'Synced recently. Try again in a bit.', 429);
  const b = await c.req.json().catch(() => ({}));
  try {
    await syncInstagram(u.id, (Array.isArray(b.made) ? b.made : []).slice(0, 200).map((m) => ({ templateId: String(m.templateId || '').slice(0, 40), text: String(m.text || '').slice(0, 400) })));
    return c.json(await insightsFor(u.id));
  } catch (e) {
    return bad(c, e.message, e.status || 502);
  }
});

app.delete('/api/instagram', requireUser, async (c) => {
  await deleteInstagram(c.get('user').id);
  return c.json({ ok: true });
});

// ---------- Reels (MP4 via HyperFrames) ----------
app.post('/api/reels/render', requireUser, bodyLimit({ maxSize: 45_000_000 }), async (c) => {
  const b = await c.req.json().catch(() => null);
  if (!b) return bad(c, 'Bad request');
  try {
    return c.json(await startRender(c.get('user').id, b));
  } catch (e) {
    return bad(c, e.status ? e.message : 'Couldn’t start the render.', e.status || 500);
  }
});
app.get('/api/reels/render/:id', requireUser, (c) => {
  const j = getJob(c.req.param('id'));
  if (!j || j.user !== c.get('user').id) return bad(c, 'Not found', 404);
  return c.json(publicJob(j, PUBLIC_URL));
});
app.get('/r/:file', async (c) => {
  const id = c.req.param('file').replace(/\.mp4$/, '');
  const file = /^[0-9a-f-]{36}$/.test(id) ? jobFile(id) : null;
  if (!file) return c.notFound();
  const size = statSync(file).size;
  const range = /bytes=(\d*)-(\d*)/.exec(c.req.header('range') || '');
  const headers = { 'content-type': 'video/mp4', 'accept-ranges': 'bytes', 'cache-control': 'private, max-age=3600', 'content-disposition': `inline; filename="curbside-reel.mp4"` };
  // Reels are a few MB: read the bytes instead of streaming, so an aborted range request can't break the stream.
  const buf = await readFile(file);
  if (range) {
    const start = range[1] ? Number(range[1]) : 0;
    const end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start > end || start >= size) return c.body(null, 416, { 'content-range': `bytes */${size}` });
    return c.body(buf.subarray(start, end + 1), 206, { ...headers, 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': String(end - start + 1) });
  }
  return c.body(buf, 200, { ...headers, 'content-length': String(size) });
});

// ---------- Cloud workspace (each account's data + photos, synced across devices) ----------
app.get('/api/state', requireUser, async (c) => {
  const s = await cloud.getState(c.get('user').id);
  // Cheap check for other devices' changes: send ?rev=N and get only the revision back if nothing changed.
  if (c.req.query('rev') && Number(c.req.query('rev')) === s.rev) return c.json({ rev: s.rev, unchanged: true });
  return c.json(s);
});
app.put('/api/state', requireUser, bodyLimit({ maxSize: 6_500_000, onError: (c) => bad(c, 'Your workspace is too large to save.', 413) }), async (c) => {
  const uid = c.get('user').id;
  const b = await c.req.json().catch(() => null);
  if (!b) return bad(c, 'Bad request');
  try {
    const r = await cloud.putState(uid, b.data, b.baseRev ?? 0);
    if (r.conflict) return c.json(r, 409);
    cloud.pruneFiles(uid, b.data).catch((e) => console.error('prune', e.message));
    return c.json(r);
  } catch (e) {
    return bad(c, e.status ? e.message : 'Couldn’t save. Try again.', e.status || 500);
  }
});
app.post('/api/files', requireUser, bodyLimit({ maxSize: 82_000_000, onError: (c) => bad(c, 'That file is too large.', 413) }), async (c) => {
  const uid = c.get('user').id;
  if (limited(uid, 'upload')) return bad(c, 'Too many uploads at once. Try again in a minute.', 429);
  const b = await c.req.json().catch(() => null);
  try {
    const name = await cloud.saveFile(uid, b?.dataUrl);
    return c.json({ url: `${PUBLIC_URL}/f/${name}` });
  } catch (e) {
    return bad(c, e.status ? e.message : 'Upload failed.', e.status || 500);
  }
});
app.get('/f/:name', async (c) => {
  const m = /bytes=(\d*)-(\d*)/.exec(c.req.header('range') || '');
  const want = m && m[1] ? [Number(m[1]), m[2] ? Number(m[2]) : undefined] : null;
  const f = await cloud.readBlob(c.req.param('name'), want).catch((e) => (console.error('file read', e.message), undefined));
  if (f === undefined) return bad(c, 'Couldn’t load that file.', 502);
  if (!f) return want ? c.body(null, 416) : c.notFound();
  // Random 144-bit names; cross-origin readable so the web editor can draw them on a canvas.
  const headers = { 'content-type': f.type, 'cache-control': 'public, max-age=31536000, immutable', 'access-control-allow-origin': '*', 'accept-ranges': 'bytes', 'x-robots-tag': 'noindex' };
  if (f.range) return c.body(f.body, 206, { ...headers, 'content-range': `bytes ${f.range[0]}-${f.range[1]}/${f.size}`, 'content-length': String(f.body.length) });
  return c.body(f.body, 200, { ...headers, 'content-length': String(f.body.length) });
});

// ---------- Posting, scheduling, auto-DMs (Outstand) ----------
const sendErr = (c, e) => bad(c, e.status ? e.message : 'Something went wrong. Try again.', e.status || 500);
app.get('/api/social/status', requireUser, (c) => c.json({ available: social.outstandOn, networks: social.NETWORKS }));
app.post('/api/social/connect', requireUser, async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const ret = b.ret || 'curbside://social';
  if (!okReturn(ret)) return bad(c, 'Bad return address');
  try {
    return c.json({ url: await social.connectUrl(c.get('user').id, String(b.network || ''), ret, PUBLIC_URL) });
  } catch (e) {
    return sendErr(c, e);
  }
});
app.get('/social/callback', async (c) => {
  try {
    const st = await social.finishConnect(c.req.query());
    return c.redirect(withParams(okReturn(st.r) ? st.r : 'curbside://social', { connected: st.n }));
  } catch (e) {
    return html(c, simplePage('Couldn’t connect', `${e.message}\n\nClose this window and try again from Curbside.`, PUBLIC_URL), 400);
  }
});
app.get('/api/social/accounts', requireUser, async (c) => {
  const uid = c.get('user').id;
  try {
    return c.json({ accounts: c.req.query('sync') && social.outstandOn ? await social.syncAccounts(uid) : await social.listAccounts(uid), available: social.outstandOn });
  } catch (e) {
    return c.json({ accounts: await social.listAccounts(uid), available: social.outstandOn, error: e.message });
  }
});
app.delete('/api/social/accounts/:id', requireUser, async (c) => {
  try {
    await social.disconnect(c.get('user').id, c.req.param('id'));
    return c.json({ ok: true });
  } catch (e) {
    return sendErr(c, e);
  }
});
app.post('/api/social/posts', requireUser, bodyLimit({ maxSize: 60_000_000 }), async (c) => {
  const uid = c.get('user').id;
  if (limited(uid, 'strategy')) return bad(c, 'Too many posts this hour.', 429);
  const b = await c.req.json().catch(() => ({}));
  try {
    let media = Array.isArray(b.media) ? b.media.slice(0, 20).map((m) => ({ dataUrl: m.dataUrl })) : [];
    if (b.reelId) {
      const job = getJob(String(b.reelId));
      if (job && job.user !== uid) return bad(c, 'Not found', 404);
      const file = jobFile(String(b.reelId));
      if (!file) return bad(c, 'That video expired. Make it again.', 404);
      media = [{ file: { bytes: await readFile(file), type: 'video/mp4' } }];
    }
    const post = await social.createPost(uid, b, media);
    if (b.dm && b.dm.keywords) {
      const rule = social.cleanRule({ ...b.dm, postId: post.id });
      await db.insertInto('dm_rules').values({ id: randomUUID(), user_id: uid, ...rule }).execute();
    }
    return c.json({ post });
  } catch (e) {
    return sendErr(c, e);
  }
});
app.get('/api/social/posts', requireUser, async (c) => c.json({ posts: await social.listPosts(c.get('user').id) }));
app.delete('/api/social/posts/:id', requireUser, async (c) => {
  try {
    await social.cancelPost(c.get('user').id, c.req.param('id'));
    return c.json({ ok: true });
  } catch (e) {
    return sendErr(c, e);
  }
});
app.get('/api/social/rules', requireUser, async (c) => c.json({ rules: await social.listRules(c.get('user').id) }));
app.post('/api/social/rules', requireUser, async (c) => {
  try {
    const r = social.cleanRule(await c.req.json().catch(() => ({})));
    const id = randomUUID();
    await db.insertInto('dm_rules').values({ id, user_id: c.get('user').id, ...r }).execute();
    return c.json({ rule: await db.selectFrom('dm_rules').selectAll().where('id', '=', id).executeTakeFirst() });
  } catch (e) {
    return sendErr(c, e);
  }
});
app.put('/api/social/rules/:id', requireUser, async (c) => {
  try {
    const r = social.cleanRule(await c.req.json().catch(() => ({})));
    const { post_id, ...upd } = r;
    await db.updateTable('dm_rules').set(upd).where('id', '=', c.req.param('id')).where('user_id', '=', c.get('user').id).execute();
    return c.json({ ok: true });
  } catch (e) {
    return sendErr(c, e);
  }
});
app.delete('/api/social/rules/:id', requireUser, async (c) => {
  await db.deleteFrom('dm_rules').where('id', '=', c.req.param('id')).where('user_id', '=', c.get('user').id).execute();
  return c.json({ ok: true });
});
app.get('/api/social/dms', requireUser, async (c) => c.json({ dms: await social.listDms(c.get('user').id) }));
app.post('/webhooks/outstand', bodyLimit({ maxSize: 1_000_000 }), async (c) => {
  const raw = await c.req.text();
  if (!social.verifySignature(raw, c.req.header('x-outstand-signature'))) return c.text('bad signature', 401);
  try {
    await social.handleWebhook(raw, PUBLIC_URL);
  } catch (e) {
    console.error('outstand webhook', e.message);
    return c.text('error', 500); // Outstand retries
  }
  return c.text('ok');
});

// ---------- AI photo + caption routes (signed-in users, or the legacy shared app key) ----------
const AI_ROUTES = { 'edit-photo': ['image', editPhoto], carousel: ['text', carousel], caption: ['text', caption], 'learn-voice': ['text', learnVoice] };
app.post('/v1/:route', bodyLimit({ maxSize: 25_000_000 }), async (c) => {
  const route = AI_ROUTES[c.req.param('route')];
  if (!route) return bad(c, 'not found', 404);
  const s = await sessionFrom(c.req.raw);
  if (!s?.user && !(APP_KEY && c.req.header('x-curbside-key') === APP_KEY)) return bad(c, 'Sign in to use AI features.', 401);
  if (limited(s?.user?.id || ip(c), route[0])) return bad(c, 'Too many AI requests. Try again in a bit.', 429);
  try {
    return c.json(await route[1](await c.req.json()));
  } catch (e) {
    console.error(c.req.path, e.message);
    return bad(c, e.status ? e.message : 'The AI service had a problem. Try again.', e.status || 502);
  }
});

// ---------- public pages ----------
const html = (c, body, code = 200) => c.html(body, code, { 'cache-control': 'no-store' });
const notFound = (c) => html(c, simplePage('Page not found', 'This page does not exist or was turned off.', PUBLIC_URL), 404);

app.get('/', (c) => html(c, simplePage('Curbside', 'Listing content and lead pages for real estate agents.', PUBLIC_URL)));
app.get('/privacy', (c) => html(c, simplePage('Privacy for people who fill in a form', LEAD_PRIVACY, PUBLIC_URL)));
app.get('/robots.txt', (c) => c.text('User-agent: *\nAllow: /\n'));

function dataUrl(c, s) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(s || '');
  if (!m) return c.notFound();
  return c.body(Buffer.from(m[2], 'base64'), 200, { 'content-type': m[1], 'cache-control': 'public, max-age=300' });
}
app.get('/i/:id', async (c) => {
  const r = await db.selectFrom('pages').select('image').where('id', '=', c.req.param('id')).where('active', '=', true).executeTakeFirst();
  return dataUrl(c, r?.image);
});
app.get('/h/:handle', async (c) => {
  const r = await db.selectFrom('profiles').select('headshot').where('handle', '=', c.req.param('handle').toLowerCase()).executeTakeFirst();
  return dataUrl(c, r?.headshot);
});

const profileByHandle = (h) => db.selectFrom('profiles').selectAll().where('handle', '=', String(h).toLowerCase()).executeTakeFirst();
const activePage = (uid, slug) => db.selectFrom('pages').selectAll().where('user_id', '=', uid).where('slug', '=', slug).where('active', '=', true).executeTakeFirst();
const forPublic = (pg) => ({ ...pg, has_image: Boolean(pg.image) });

app.get('/:handle', async (c) => {
  const p = await profileByHandle(c.req.param('handle'));
  if (!p) return notFound(c);
  const pages = await db.selectFrom('pages').select(['slug', 'title', 'subtitle', 'kind'])
    .where('user_id', '=', p.user_id).where('active', '=', true).where('kind', '!=', 'open_house').orderBy('created_at', 'desc').execute();
  return html(c, bioPage(p, pages, PUBLIC_URL));
});

app.get('/:handle/:slug', async (c) => {
  const p = await profileByHandle(c.req.param('handle'));
  const pg = p && (await activePage(p.user_id, c.req.param('slug')));
  if (!pg) return notFound(c);
  db.updateTable('pages').set({ views: sql`coalesce(views,0) + 1` }).where('id', '=', pg.id).execute().catch(() => {});
  return html(c, landingPage(p, forPublic(pg), PUBLIC_URL));
});

app.get('/:handle/:slug/guide', async (c) => {
  const p = await profileByHandle(c.req.param('handle'));
  const pg = p && (await activePage(p.user_id, c.req.param('slug')));
  if (!pg || !guideHtml(pg, p)) return notFound(c);
  return html(c, thanksPage(p, pg, PUBLIC_URL));
});

app.post('/:handle/:slug', bodyLimit({ maxSize: 20_000 }), async (c) => {
  const p = await profileByHandle(c.req.param('handle'));
  const pg = p && (await activePage(p.user_id, c.req.param('slug')));
  if (!pg) return notFound(c);
  const f = await c.req.parseBody();
  const val = (k, n = 200) => String(f[k] ?? '').trim().slice(0, n);
  const values = Object.fromEntries(Object.keys(f).map((k) => [k, val(k)]));
  if (val('website')) return html(c, thanksPage(p, pg, PUBLIC_URL)); // honeypot: pretend it worked
  if (limited(ip(c), 'lead')) return html(c, landingPage(p, forPublic(pg), PUBLIC_URL, { error: 'Too many sign-ups from this connection. Please try again later.', values }), 429);
  const email = val('email', 160);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return html(c, landingPage(p, forPublic(pg), PUBLIC_URL, { error: 'Please enter a valid email.', values }), 400);
  if (val('consent') !== 'yes') return html(c, landingPage(p, forPublic(pg), PUBLIC_URL, { error: 'Please tick the box so I can contact you.', values }), 400);
  const answers = {};
  for (const q of pg.content?.questions || []) if (val(`q_${q.id}`)) answers[q.label] = val(`q_${q.id}`);
  if (val('address')) answers['Home address'] = val('address');
  const lead = {
    id: randomUUID(), user_id: p.user_id, page_id: pg.id, name: val('name', 120), email, phone: val('phone', 40), message: val('message', 2000),
    answers: JSON.stringify(answers), status: 'new', consent: true,
    consent_text: `Agreed to be contacted by ${p.name || p.handle} by phone, text or email about real estate (page ${pg.slug}) at ${now()}`,
  };
  await db.insertInto('leads').values(lead).execute();
  notify(p, pg, { ...lead, answers }).catch((e) => console.error('email', e.message));
  return html(c, thanksPage(p, pg, PUBLIC_URL));
});

// ---------- email (optional; RESEND_API_KEY + RESEND_FROM) ----------
async function sendEmail(to, subject, text) {
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM || !to) return;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: process.env.RESEND_FROM, to: [to], subject, text }),
  });
  if (!r.ok) throw new Error(`Resend ${r.status}`);
}

async function notify(p, pg, lead) {
  const u = await db.selectFrom('user').select('email').where('id', '=', p.user_id).executeTakeFirst();
  const lines = [`New lead from "${pg.title}"`, '', `Name: ${lead.name || '-'}`, `Email: ${lead.email}`, `Phone: ${lead.phone || '-'}`, ...Object.entries(lead.answers).map(([k, v]) => `${k}: ${v}`), '', 'Open Curbside to reply.'];
  await sendEmail(p.email || u?.email, `New lead: ${lead.name || lead.email}`, lines.join('\n'));
  if (guideHtml(pg, p)) {
    await sendEmail(lead.email, pg.title, `Hi ${lead.name || 'there'},\n\nThanks for asking! Here is your copy: ${PUBLIC_URL}/${p.handle}/${pg.slug}/guide\n\n${p.name || ''}${p.phone ? `\n${p.phone}` : ''}`);
  }
}

app.notFound((c) => (c.req.path.startsWith('/api') ? bad(c, 'not found', 404) : notFound(c)));
app.onError((e, c) => {
  console.error(c.req.path, e);
  return c.req.path.startsWith('/api') || c.req.path.startsWith('/v1') ? bad(c, 'Server error', 500) : html(c, simplePage('Something went wrong', 'Please try again.', PUBLIC_URL), 500);
});

process.on('uncaughtException', (e) => console.error('uncaught', e));
process.on('unhandledRejection', (e) => console.error('unhandled', e));

serve({ fetch: app.fetch, port: PORT }, () => console.log(`Curbside API on :${PORT} · ${PUBLIC_URL} · AI ${aiOn ? 'on' : 'off'}`));
