// Instagram analytics via the Instagram API with Instagram Login (Business Login for Instagram).
// Read-only: scopes instagram_business_basic + instagram_business_manage_insights.
// Tokens are long-lived (60 days), stored encrypted, refreshed automatically.
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

import { sql } from 'kysely';

import { db } from './db.mjs';
import { listAccounts, os as outstand, outstandOn } from './outstand.mjs';

const APP_ID = process.env.IG_APP_ID || '';
const APP_SECRET = process.env.IG_APP_SECRET || '';
const VERSION = process.env.IG_API_VERSION || 'v27.0';
const AUTH = process.env.IG_AUTH_BASE || 'https://www.instagram.com';
const OAUTH = process.env.IG_OAUTH_BASE || 'https://api.instagram.com';
const GRAPH = process.env.IG_GRAPH_BASE || 'https://graph.instagram.com';
const SCOPES = ['instagram_business_basic', 'instagram_business_manage_insights'];
export const igOn = Boolean(APP_ID && APP_SECRET);
// Without our own Meta app, analytics come from the Instagram account the user connected through Outstand.
export const insightsOn = igOn || outstandOn;
const VIA_OUTSTAND = 'outstand:'; // ig_accounts.token prefix for accounts read through Outstand
const viaOutstand = (acct) => String(acct?.token || '').startsWith(VIA_OUTSTAND);

const KEY = createHash('sha256').update(process.env.IG_TOKEN_KEY || process.env.BETTER_AUTH_SECRET || 'dev-only-secret-change-me-0123456789').digest();

function seal(text) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', KEY, iv);
  const enc = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString('base64url')).join('.');
}
function open(sealed) {
  const [iv, tag, enc] = sealed.split('.').map((s) => Buffer.from(s, 'base64url'));
  const d = createDecipheriv('aes-256-gcm', KEY, iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString('utf8');
}

// ---------- schema ----------
export async function migrateInstagram() {
  await db.schema.createTable('ig_accounts').ifNotExists()
    .addColumn('user_id', 'text', (c) => c.primaryKey())
    .addColumn('ig_user_id', 'text').addColumn('username', 'text').addColumn('account_type', 'text')
    .addColumn('followers', 'integer').addColumn('media_count', 'integer').addColumn('picture', 'text')
    .addColumn('token', 'text', (c) => c.notNull()).addColumn('token_expires', 'timestamptz')
    .addColumn('connected_at', 'timestamptz', (c) => c.defaultTo(sql`now()`)).addColumn('last_sync', 'timestamptz').addColumn('last_error', 'text')
    .addColumn('totals', 'jsonb')
    .execute();
  await db.schema.createTable('ig_media').ifNotExists()
    .addColumn('id', 'text', (c) => c.primaryKey())
    .addColumn('user_id', 'text', (c) => c.notNull())
    .addColumn('caption', 'text').addColumn('media_type', 'text').addColumn('product_type', 'text')
    .addColumn('permalink', 'text').addColumn('thumbnail', 'text').addColumn('posted_at', 'timestamptz')
    .addColumn('views', 'integer').addColumn('reach', 'integer').addColumn('saved', 'integer').addColumn('shares', 'integer')
    .addColumn('likes', 'integer').addColumn('comments', 'integer').addColumn('interactions', 'integer')
    .addColumn('follows', 'integer').addColumn('profile_visits', 'integer')
    .addColumn('template_id', 'text').addColumn('synced_at', 'timestamptz')
    .execute();
  await db.schema.createIndex('ig_media_user').ifNotExists().on('ig_media').columns(['user_id', 'posted_at']).execute();
  await db.schema.createTable('ig_daily').ifNotExists()
    .addColumn('user_id', 'text', (c) => c.notNull()).addColumn('date', 'text', (c) => c.notNull())
    .addColumn('followers', 'integer').addColumn('reach', 'integer')
    .addPrimaryKeyConstraint('ig_daily_pk', ['user_id', 'date'])
    .execute();
}

export async function deleteInstagram(uid) {
  await db.deleteFrom('ig_media').where('user_id', '=', uid).execute();
  await db.deleteFrom('ig_daily').where('user_id', '=', uid).execute();
  await db.deleteFrom('ig_accounts').where('user_id', '=', uid).execute();
}

// ---------- OAuth ----------
const sign = (payload) => {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${createHmac('sha256', KEY).update(body).digest('base64url')}`;
};
function verify(state) {
  const [body, mac] = String(state || '').split('.');
  if (!body || !mac) return null;
  const want = createHmac('sha256', KEY).update(body).digest();
  const got = Buffer.from(mac, 'base64url');
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  const p = JSON.parse(Buffer.from(body, 'base64url').toString());
  return Date.now() - p.t < 15 * 60_000 ? p : null;
}

export const redirectUri = (publicUrl) => process.env.IG_REDIRECT_URI || `${publicUrl}/instagram/callback`;

export function authUrl(uid, ret, publicUrl) {
  const q = new URLSearchParams({
    client_id: APP_ID, redirect_uri: redirectUri(publicUrl), response_type: 'code', scope: SCOPES.join(','),
    state: sign({ u: uid, r: ret, t: Date.now(), n: randomBytes(6).toString('hex') }),
  });
  return `${AUTH}/oauth/authorize?${q}`;
}

async function getJson(url, init) {
  const r = await fetch(url, init);
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) {
    const e = new Error(j.error?.message || j.error_message || `Instagram ${r.status}`);
    e.code = j.error?.code;
    throw e;
  }
  return j;
}

const graph = (path, token, params = {}) => getJson(`${GRAPH}/${VERSION}/${path}?${new URLSearchParams({ ...params, access_token: token })}`);

/** Handles the redirect back from Instagram. Returns { uid, ret } or throws. */
export async function finishAuth({ code, state, publicUrl }) {
  const st = verify(state);
  if (!st) throw new Error('This sign-in link expired. Try connecting again.');
  const form = new URLSearchParams({ client_id: APP_ID, client_secret: APP_SECRET, grant_type: 'authorization_code', redirect_uri: redirectUri(publicUrl), code: String(code).replace(/#_$/, '') });
  const short = await getJson(`${OAUTH}/oauth/access_token`, { method: 'POST', body: form, headers: { 'content-type': 'application/x-www-form-urlencoded' } });
  const granted = String(short.permissions || '').split(',');
  if (short.permissions && !granted.includes('instagram_business_manage_insights')) throw new Error('Curbside needs permission to read your insights. Connect again and keep that box ticked.');
  const long = await getJson(`${GRAPH}/access_token?${new URLSearchParams({ grant_type: 'ig_exchange_token', client_secret: APP_SECRET, access_token: short.access_token })}`);
  const me = await graph('me', long.access_token, { fields: 'user_id,username,account_type,followers_count,media_count,profile_picture_url' });
  const row = {
    user_id: st.u, ig_user_id: String(me.user_id || me.id || short.user_id), username: me.username, account_type: me.account_type || null,
    followers: me.followers_count ?? null, media_count: me.media_count ?? null, picture: me.profile_picture_url || null,
    token: seal(long.access_token), token_expires: new Date(Date.now() + (long.expires_in || 5_184_000) * 1000).toISOString(),
    connected_at: new Date().toISOString(), last_error: null,
  };
  await db.insertInto('ig_accounts').values(row).onConflict((oc) => oc.column('user_id').doUpdateSet(row)).execute();
  return { uid: st.u, ret: st.r };
}

async function tokenFor(acct) {
  let token = open(acct.token);
  const left = new Date(acct.token_expires).getTime() - Date.now();
  const age = Date.now() - new Date(acct.connected_at).getTime();
  if (left < 7 * 864e5 && age > 864e5) {
    try {
      const r = await getJson(`${GRAPH}/refresh_access_token?${new URLSearchParams({ grant_type: 'ig_refresh_token', access_token: token })}`);
      token = r.access_token;
      await db.updateTable('ig_accounts').set({ token: seal(token), token_expires: new Date(Date.now() + r.expires_in * 1000).toISOString() }).where('user_id', '=', acct.user_id).execute();
    } catch {}
  }
  return token;
}

// ---------- sync ----------
const norm = (s) => String(s || '').toLowerCase().replace(/#[\p{L}\p{N}_]+/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().slice(0, 70);
const metricVal = (data, name) => {
  const m = (data || []).find((x) => x.name === name);
  return m?.values?.[0]?.value ?? m?.total_value?.value ?? null;
};

async function mediaInsights(id, productType, token) {
  const base = productType === 'REELS' ? 'views,reach,saved,shares,likes,comments,total_interactions' : 'views,reach,saved,shares,likes,comments,total_interactions';
  const out = {};
  try {
    const r = await graph(`${id}/insights`, token, { metric: base });
    for (const k of base.split(',')) out[k] = metricVal(r.data, k);
  } catch {
    // Some metrics are missing on older media; fall back to the core ones one at a time.
    for (const k of ['reach', 'views', 'saved', 'shares']) {
      try {
        out[k] = metricVal((await graph(`${id}/insights`, token, { metric: k })).data, k);
      } catch {}
    }
  }
  if (productType !== 'REELS') {
    try {
      const r = await graph(`${id}/insights`, token, { metric: 'follows,profile_visits' });
      out.follows = metricVal(r.data, 'follows');
      out.profile_visits = metricVal(r.data, 'profile_visits');
    } catch {}
  }
  return out;
}

async function accountTotals(igId, token, sinceDays, untilDays) {
  const until = Math.floor((Date.now() - untilDays * 864e5) / 1000);
  const since = Math.floor((Date.now() - sinceDays * 864e5) / 1000);
  const out = {};
  for (const m of ['reach', 'views', 'profile_links_taps', 'accounts_engaged', 'total_interactions']) {
    try {
      const r = await graph(`${igId}/insights`, token, { metric: m, period: 'day', metric_type: 'total_value', since, until });
      out[m] = metricVal(r.data, m);
    } catch {
      out[m] = null;
    }
  }
  return out;
}

// ---------- Outstand analytics ----------
/** The user's Instagram account connected for posting (each user is their own Outstand tenant). */
async function outstandIg(uid) {
  const accts = await listAccounts(uid);
  return accts.find((a) => a.network === 'instagram' && a.active) || null;
}

/** Links (or unlinks) the Outstand Instagram account as this user's insights source. Returns the ig_accounts row. */
export async function linkOutstand(uid) {
  if (!outstandOn) return null;
  const cur = await db.selectFrom('ig_accounts').selectAll().where('user_id', '=', uid).executeTakeFirst();
  if (cur && !viaOutstand(cur)) return cur; // direct Instagram login wins
  const a = await outstandIg(uid);
  if (!a) {
    if (cur) await deleteInstagram(uid); // account was disconnected in Posting
    return null;
  }
  if (cur && cur.token === VIA_OUTSTAND + a.id) return cur;
  if (cur) await deleteInstagram(uid); // switched to a different Instagram account
  const row = { user_id: uid, ig_user_id: a.id, username: a.username || a.nickname, token: VIA_OUTSTAND + a.id };
  await db.insertInto('ig_accounts').values(row).execute();
  return db.selectFrom('ig_accounts').selectAll().where('user_id', '=', uid).executeTakeFirst();
}

const unix = (daysAgo) => Math.floor((Date.now() - daysAgo * 864e5) / 1000);
async function outstandTotals(id, sinceDays, untilDays) {
  const d = (await outstand(`/v1/social-accounts/${encodeURIComponent(id)}/metrics?since=${unix(sinceDays)}&until=${unix(untilDays)}`)).data || {};
  const e = d.engagement || {};
  return { followers: d.followers_count ?? null, posts: d.posts_count ?? null, reach: e.reach ?? null, views: e.views ?? null, profile_links_taps: e.profile_links_taps ?? null, accounts_engaged: e.accounts_engaged ?? null, total_interactions: e.total_interactions ?? null, followers_gained: d.follower_growth?.net_follower_change ?? null };
}

const IMPORT_LIMIT = Math.max(0, Number(process.env.OUTSTAND_IMPORT_LIMIT ?? 30));

async function syncViaOutstand(uid, acct, madeCaptions) {
  const id = acct.token.slice(VIA_OUTSTAND.length);
  const t = acct.totals || {};
  // Once per account: ask Outstand to import recent posts made outside Curbside, so the numbers aren't
  // only Curbside's own posts. Each imported post is one Outstand usage unit (OUTSTAND_IMPORT_LIMIT, 0 = off).
  let importedAt = t.importedAt || null;
  if (!importedAt && IMPORT_LIMIT > 0) {
    try {
      await outstand(`/v1/social-accounts/${encodeURIComponent(id)}/imports`, { method: 'POST', body: { since: new Date(Date.now() - 120 * 864e5).toISOString(), limit: IMPORT_LIMIT } });
    } catch (e) {
      console.error('outstand import', e.message);
    }
    importedAt = new Date().toISOString();
  }
  const [cur, prev] = await Promise.all([outstandTotals(id, 30, 0), outstandTotals(id, 60, 30).catch(() => ({}))]);
  const list = await outstand(`/v1/posts?${new URLSearchParams({ social_account_id: id, limit: '50' })}`);
  const made = new Map(madeCaptions.filter((m) => m?.text).map((m) => [norm(m.text), String(m.templateId || 'curbside')]));
  const ours = new Set((await db.selectFrom('social_posts').select('outstand_id').where('user_id', '=', uid).execute().catch(() => [])).map((r) => r.outstand_id).filter(Boolean));
  const now = new Date().toISOString();
  for (const p of list.posts || list.data || []) {
    const target = (p.socialAccounts || []).find((s) => String(s.id) === String(id));
    if (!target?.publishedAt && !p.publishedAt) continue; // analytics exist only for published posts
    let m = {}, entry = {};
    try {
      const a = await outstand(`/v1/posts/${encodeURIComponent(p.id)}/analytics`);
      entry = (a.metrics_by_account || []).find((x) => String(x.social_account?.id) === String(id)) || a.metrics_by_account?.[0] || {};
      m = entry.metrics || {};
    } catch {
      continue;
    }
    const media = (p.containers || []).flatMap((c) => c.media || []);
    const caption = (p.containers || []).map((c) => c.content || '').find(Boolean) || '';
    const isVideo = (u) => /\.(mp4|mov|m4v)(\?|$)/i.test(u || '');
    const product = String(m.media_product_type || '').toUpperCase();
    const mediaType = product === 'REELS' ? 'VIDEO' : media.length > 1 ? 'CAROUSEL_ALBUM' : isVideo(media[0]?.url) ? 'VIDEO' : 'IMAGE';
    if (product === 'STORY') continue; // stories expire; keep feed numbers comparable
    const key = norm(caption);
    const row = {
      id: `os_${p.id}`, user_id: uid, caption: caption.slice(0, 2200), media_type: mediaType, product_type: product || 'FEED',
      permalink: entry.platform_post_url || target?.platformPostUrl || null, thumbnail: media.find((x) => !isVideo(x.url))?.url || null,
      posted_at: entry.published_at || target?.publishedAt || p.publishedAt,
      views: m.views ?? m.total_plays ?? null, reach: m.reach ?? null, saved: m.platform_specific?.saves ?? m.platform_specific?.saved ?? null, shares: m.shares ?? null,
      likes: m.likes ?? null, comments: m.comments ?? null, interactions: m.total_interactions ?? m.engagement_total ?? null,
      follows: m.follows ?? null, profile_visits: m.profile_visits ?? null,
      template_id: ours.has(p.id) ? (made.get(key) || 'curbside') : key && made.has(key) ? made.get(key) : null, synced_at: now,
    };
    const { template_id, ...upd } = row;
    await db.insertInto('ig_media').values(row).onConflict((oc) => oc.column('id').doUpdateSet(template_id ? row : upd)).execute();
  }
  const today = now.slice(0, 10);
  await db.insertInto('ig_daily').values({ user_id: uid, date: today, followers: cur.followers }).onConflict((oc) => oc.columns(['user_id', 'date']).doUpdateSet({ followers: cur.followers })).execute();
  await db.updateTable('ig_accounts').set({ followers: cur.followers, media_count: cur.posts, last_sync: now, last_error: null, totals: JSON.stringify({ cur, prev, importedAt }) }).where('user_id', '=', uid).execute();
}

/** Pulls the last 50 posts with insights, 30-day account totals and today's follower count. */
export async function syncInstagram(uid, madeCaptions = []) {
  const acct = (await linkOutstand(uid).catch(() => null)) || (await db.selectFrom('ig_accounts').selectAll().where('user_id', '=', uid).executeTakeFirst());
  if (!acct) throw Object.assign(new Error('Instagram is not connected.'), { status: 404 });
  if (viaOutstand(acct)) {
    try {
      return await syncViaOutstand(uid, acct, madeCaptions);
    } catch (e) {
      await db.updateTable('ig_accounts').set({ last_error: e.message.slice(0, 300), last_sync: new Date().toISOString() }).where('user_id', '=', uid).execute();
      throw e;
    }
  }
  try {
    const token = await tokenFor(acct);
    const me = await graph('me', token, { fields: 'user_id,username,followers_count,media_count,profile_picture_url' });
    const list = await graph('me/media', token, { fields: 'id,caption,media_type,media_product_type,permalink,thumbnail_url,media_url,timestamp,like_count,comments_count', limit: 50 });
    const made = new Map(madeCaptions.filter((m) => m?.text).map((m) => [norm(m.text), String(m.templateId || 'curbside')]));
    const now = new Date().toISOString();
    for (const m of list.data || []) {
      const ins = await mediaInsights(m.id, m.media_product_type, token);
      const key = norm(m.caption);
      const row = {
        id: m.id, user_id: uid, caption: (m.caption || '').slice(0, 2200), media_type: m.media_type, product_type: m.media_product_type,
        permalink: m.permalink, thumbnail: m.thumbnail_url || (m.media_type !== 'VIDEO' ? m.media_url : null) || null, posted_at: m.timestamp,
        views: ins.views, reach: ins.reach, saved: ins.saved, shares: ins.shares, likes: ins.likes ?? m.like_count ?? null, comments: ins.comments ?? m.comments_count ?? null,
        interactions: ins.total_interactions, follows: ins.follows ?? null, profile_visits: ins.profile_visits ?? null,
        template_id: key && made.has(key) ? made.get(key) : null, synced_at: now,
      };
      const { template_id, ...upd } = row;
      await db.insertInto('ig_media').values(row).onConflict((oc) => oc.column('id').doUpdateSet(template_id ? row : upd)).execute();
    }
    const igId = String(me.user_id || acct.ig_user_id);
    const [cur, prev] = [await accountTotals(igId, token, 30, 0), await accountTotals(igId, token, 60, 30)];
    const today = now.slice(0, 10);
    await db.insertInto('ig_daily').values({ user_id: uid, date: today, followers: me.followers_count ?? null }).onConflict((oc) => oc.columns(['user_id', 'date']).doUpdateSet({ followers: me.followers_count ?? null })).execute();
    await db.updateTable('ig_accounts').set({
      username: me.username, followers: me.followers_count ?? null, media_count: me.media_count ?? null, picture: me.profile_picture_url || acct.picture,
      last_sync: now, last_error: null, totals: JSON.stringify({ cur, prev }),
    }).where('user_id', '=', uid).execute();
  } catch (e) {
    await db.updateTable('ig_accounts').set({ last_error: e.message.slice(0, 300), last_sync: new Date().toISOString() }).where('user_id', '=', uid).execute();
    if (e.code === 190) throw Object.assign(new Error('Instagram signed you out. Connect again.'), { status: 401 });
    throw e;
  }
}

// ---------- analysis ----------
const FORMULAS = [
  ['before_after', 'Empty vs Staged', /virtually staged|before (?:and|&|\/) after|empty vs/i],
  ['price_point', 'What $X gets you', /what \$|gets you in/i],
  ['guess_price', 'Guess the price', /guess the price|guess (?:what|how much)/i],
  ['lead_magnet', 'Lead magnet', /free (?:guide|checklist|quiz)|link in (?:my )?bio|home(?:'s)? (?:value|worth)/i],
  ['open_house', 'Open house', /open house/i],
  ['just_sold', 'Just sold / under contract', /just sold|\bsold\b|under contract|pending/i],
  ['just_listed', 'Just listed / coming soon', /just listed|new listing|coming soon|on the market/i],
  ['tour', 'Photo tour', /\btour\b|swipe (?:through|for)/i],
  ['local', 'Local guide', /this weekend|things to do|coffee|restaurant|favorite spots?|local (?:guide|picks)|farmers market/i],
  ['authority', 'Tips and myths', /\bmyth\b|\btip\b|mistake|checklist|market update|how to|did you know/i],
  ['personal', 'About me', /meet (?:your|me)|about me|behind the scenes|my story|client (?:love|review)|testimonial/i],
];
export const formulaOf = (caption) => (FORMULAS.find(([, , re]) => re.test(caption || '')) || ['other', 'Other'])[0];
const FORMULA_LABEL = Object.fromEntries([...FORMULAS.map(([k, l]) => [k, l]), ['other', 'Other']]);
const FORMAT_LABEL = { CAROUSEL_ALBUM: 'Carousels', REELS: 'Reels', IMAGE: 'Single photos', VIDEO: 'Videos' };
const formatOf = (m) => (m.product_type === 'REELS' ? 'REELS' : m.media_type);

const median = (xs) => {
  const v = xs.filter((x) => typeof x === 'number').sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = v.length >> 1;
  return v.length % 2 ? v[mid] : Math.round((v[mid - 1] + v[mid]) / 2);
};
const per1k = (num, den) => (den ? Math.round((num / den) * 10000) / 10 : null);
const fmt = (n) => (n == null ? '-' : n >= 10000 ? `${Math.round(n / 1000)}K` : n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K` : String(n));
const pct = (a, b) => (a != null && b ? Math.round(((a - b) / b) * 100) : null);
const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function group(media, keyFn, labelFn) {
  const g = new Map();
  for (const m of media) {
    const k = keyFn(m);
    g.set(k, [...(g.get(k) || []), m]);
  }
  return [...g.entries()].map(([k, ms]) => {
    const reach = ms.reduce((a, m) => a + (m.reach || 0), 0);
    return {
      key: k, label: labelFn(k), posts: ms.length,
      medianReach: median(ms.map((m) => m.reach)), medianViews: median(ms.map((m) => m.views)),
      savesPer1k: per1k(ms.reduce((a, m) => a + (m.saved || 0), 0), reach),
      sharesPer1k: per1k(ms.reduce((a, m) => a + (m.shares || 0), 0), reach),
    };
  }).sort((a, b) => (b.medianReach ?? -1) - (a.medianReach ?? -1));
}

/** Everything the Insights screen, Brand Brain and the strategist need, in one object. */
export async function insightsFor(uid) {
  const acct = (await linkOutstand(uid).catch(() => null)) || (await db.selectFrom('ig_accounts').selectAll().where('user_id', '=', uid).executeTakeFirst());
  if (!acct) return { connected: false, available: insightsOn, via: igOn ? 'instagram' : 'outstand' };
  const media = await db.selectFrom('ig_media').selectAll().where('user_id', '=', uid).orderBy('posted_at', 'desc').limit(50).execute();
  const since = Date.now() - 90 * 864e5;
  const recent = media.filter((m) => new Date(m.posted_at).getTime() >= since);
  const pool = recent.length >= 6 ? recent : media;
  const byFormat = group(pool, formatOf, (k) => FORMAT_LABEL[k] || k);
  const byFormula = group(pool, (m) => formulaOf(m.caption), (k) => FORMULA_LABEL[k]);
  const byDay = group(pool, (m) => new Date(m.posted_at).getDay(), (k) => DOW[k]);
  const made = group(pool, (m) => (m.template_id ? 'curbside' : 'other'), (k) => (k === 'curbside' ? 'Made in Curbside' : 'Made elsewhere'));
  const daily = await db.selectFrom('ig_daily').select(['date', 'followers']).where('user_id', '=', uid).orderBy('date', 'desc').limit(60).execute();
  const t = acct.totals || { cur: {}, prev: {} };
  const gained = t.cur?.followers_gained;
  const ago30 = daily.find((d) => d.date <= new Date(Date.now() - 28 * 864e5).toISOString().slice(0, 10));

  const insights = [];
  const fmtRows = byFormat.filter((r) => r.posts >= 3 && r.medianReach != null);
  if (fmtRows.length >= 2) {
    const [a, z] = [fmtRows[0], fmtRows[fmtRows.length - 1]];
    if (a.medianReach > z.medianReach * 1.2) insights.push(`${a.label} reach the most people for you: a typical one reaches ${fmt(a.medianReach)}, versus ${fmt(z.medianReach)} for ${z.label.toLowerCase()}.`);
  }
  const formRows = byFormula.filter((r) => r.posts >= 2 && r.key !== 'other');
  if (formRows.length) {
    const best = formRows[0];
    insights.push(`Your best formula is ${best.label}: ${fmt(best.medianReach)} typical reach across ${best.posts} posts.`);
    const saves = [...formRows].filter((r) => r.savesPer1k != null).sort((a, b) => b.savesPer1k - a.savesPer1k)[0];
    if (saves && saves.savesPer1k > 0 && saves.key !== best.key) insights.push(`${saves.label} posts get saved the most: ${saves.savesPer1k} saves per 1,000 people reached.`);
  }
  const dayRows = byDay.filter((r) => r.posts >= 2);
  if (dayRows.length >= 3) insights.push(`${dayRows[0].label} is your best day to post (typical reach ${fmt(dayRows[0].medianReach)}).`);
  const lt = t.cur?.profile_links_taps, ltp = t.prev?.profile_links_taps;
  if (lt != null) insights.push(`${lt} link taps from your profile in the last 30 days${pct(lt, ltp) != null ? `, ${pct(lt, ltp) >= 0 ? 'up' : 'down'} ${Math.abs(pct(lt, ltp))}% from the month before` : ''}.`);
  const mk = made.find((r) => r.key === 'curbside'), other = made.find((r) => r.key === 'other');
  if (mk?.posts >= 2 && other?.posts >= 2 && mk.medianReach && other.medianReach) {
    insights.push(`Posts made in Curbside reach ${mk.medianReach >= other.medianReach ? `${(mk.medianReach / other.medianReach).toFixed(1)}× as many` : 'fewer'} people as your other posts.`);
  }

  return {
    connected: true, available: insightsOn, via: viaOutstand(acct) ? 'outstand' : 'instagram',
    account: { username: acct.username, followers: acct.followers, picture: acct.picture, followersDelta30: ago30?.followers != null && acct.followers != null ? acct.followers - ago30.followers : gained ?? null, lastSync: acct.last_sync, error: acct.last_error },
    totals: {
      reach: t.cur?.reach ?? null, reachPrev: t.prev?.reach ?? null, views: t.cur?.views ?? null, viewsPrev: t.prev?.views ?? null,
      linkTaps: lt ?? null, linkTapsPrev: ltp ?? null, engaged: t.cur?.accounts_engaged ?? null, engagedPrev: t.prev?.accounts_engaged ?? null,
    },
    byFormat, byFormula, byDay: [...byDay].sort((a, b) => Number(a.key) - Number(b.key)), made,
    top: [...pool].sort((a, b) => (b.reach || 0) - (a.reach || 0)).slice(0, 5).map(pub),
    recent: media.slice(0, 24).map(pub),
    insights,
  };
}

const pub = (m) => ({
  id: m.id, caption: (m.caption || '').slice(0, 160), format: FORMAT_LABEL[formatOf(m)] || m.media_type, formula: FORMULA_LABEL[formulaOf(m.caption)],
  permalink: m.permalink, thumbnail: m.thumbnail, postedAt: m.posted_at, reach: m.reach, views: m.views, saved: m.saved, shares: m.shares,
  likes: m.likes, comments: m.comments, made: Boolean(m.template_id),
});

/** Compact numbers for the strategist prompt (no captions beyond a short hook, no other people's data). */
export function strategistSummary(ins) {
  if (!ins?.connected) return null;
  const rows = (rs) => rs.filter((r) => r.posts >= 2).slice(0, 8).map(({ label, posts, medianReach, savesPer1k, sharesPer1k }) => ({ label, posts, medianReach, savesPer1k, sharesPer1k }));
  return {
    followers: ins.account.followers, followersDelta30: ins.account.followersDelta30, totals30: ins.totals,
    byFormat: rows(ins.byFormat), byFormula: rows(ins.byFormula), byDay: rows(ins.byDay),
    topPosts: ins.top.slice(0, 3).map((m) => ({ hook: m.caption.split('\n')[0].slice(0, 80), format: m.format, reach: m.reach, saved: m.saved })),
    findings: ins.insights,
  };
}
