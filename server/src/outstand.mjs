// Posting, scheduling and comment-keyword auto-DMs through Outstand (outstand.so), a unified
// social media API. Curbside keeps the user ↔ account mapping, the posts it created, the DM rules
// and a log of every DM it sent. The Outstand API key stays on this server.
import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

import { sql } from 'kysely';

import { db } from './db.mjs';

const KEY = process.env.OUTSTAND_API_KEY || '';
const BASE = (process.env.OUTSTAND_BASE || 'https://api.outstand.so').replace(/\/$/, '');
const HOOK_SECRET = process.env.OUTSTAND_WEBHOOK_SECRET || '';
const STATE_KEY = createHash('sha256').update('outstand:' + (process.env.BETTER_AUTH_SECRET || 'dev-only-secret-change-me-0123456789')).digest();
export const outstandOn = Boolean(KEY);
export const NETWORKS = ['instagram', 'facebook', 'tiktok', 'linkedin', 'threads', 'youtube'];
const IG_SCOPES = 'instagram_business_basic,instagram_business_content_publish,instagram_business_manage_comments,instagram_business_manage_insights,instagram_business_manage_messages';

const err = (status, message) => Object.assign(new Error(message), { status });

export async function os(path, { method = 'GET', body } = {}) {
  if (!KEY) throw err(503, 'Posting isn’t set up on this server yet.');
  const r = await fetch(BASE + path, {
    method,
    headers: { authorization: `Bearer ${KEY}`, ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.success === false) throw err(r.status >= 500 ? 502 : r.status === 404 ? 404 : 400, j.error?.message || j.message || j.error || `Outstand ${r.status}`);
  return j;
}

// ---------- schema ----------
export async function migrateOutstand() {
  await db.schema.createTable('social_accounts').ifNotExists()
    .addColumn('id', 'text', (c) => c.primaryKey()) // Outstand account id
    .addColumn('user_id', 'text', (c) => c.notNull())
    .addColumn('network', 'text').addColumn('username', 'text').addColumn('nickname', 'text')
    .addColumn('active', 'boolean', (c) => c.defaultTo(true))
    .addColumn('connected_at', 'timestamptz', (c) => c.defaultTo(sql`now()`))
    .execute();
  await db.schema.createTable('social_posts').ifNotExists()
    .addColumn('id', 'text', (c) => c.primaryKey())
    .addColumn('user_id', 'text', (c) => c.notNull())
    .addColumn('outstand_id', 'text')
    .addColumn('kind', 'text').addColumn('caption', 'text').addColumn('accounts', 'jsonb').addColumn('media', 'jsonb')
    .addColumn('scheduled_at', 'timestamptz').addColumn('status', 'text', (c) => c.defaultTo('pending'))
    .addColumn('results', 'jsonb').addColumn('error', 'text').addColumn('source', 'text')
    .addColumn('created_at', 'timestamptz', (c) => c.defaultTo(sql`now()`))
    .execute();
  await db.schema.createIndex('social_posts_user').ifNotExists().on('social_posts').columns(['user_id', 'created_at']).execute();
  await db.schema.createTable('dm_rules').ifNotExists()
    .addColumn('id', 'text', (c) => c.primaryKey())
    .addColumn('user_id', 'text', (c) => c.notNull())
    .addColumn('account_id', 'text') // null = every connected account
    .addColumn('keywords', 'jsonb', (c) => c.notNull())
    .addColumn('message', 'text', (c) => c.notNull())
    .addColumn('page_id', 'text') // optional Curbside lead page; its link is added to the DM
    .addColumn('post_id', 'text') // optional: only comments on this Curbside post
    .addColumn('platform_post_ids', 'jsonb', (c) => c.defaultTo(sql`'[]'::jsonb`))
    .addColumn('active', 'boolean', (c) => c.defaultTo(true))
    .addColumn('sends', 'integer', (c) => c.defaultTo(0))
    .addColumn('created_at', 'timestamptz', (c) => c.defaultTo(sql`now()`))
    .execute();
  await db.schema.createTable('dm_log').ifNotExists()
    .addColumn('comment_id', 'text', (c) => c.primaryKey())
    .addColumn('user_id', 'text', (c) => c.notNull())
    .addColumn('rule_id', 'text').addColumn('account_id', 'text').addColumn('network', 'text')
    .addColumn('author', 'text').addColumn('text', 'text').addColumn('status', 'text').addColumn('error', 'text')
    .addColumn('created_at', 'timestamptz', (c) => c.defaultTo(sql`now()`))
    .execute();
  await db.schema.createTable('webhook_events').ifNotExists()
    .addColumn('id', 'text', (c) => c.primaryKey())
    .addColumn('event', 'text')
    .addColumn('received_at', 'timestamptz', (c) => c.defaultTo(sql`now()`))
    .execute();
}

export async function deleteSocial(uid) {
  const accts = await db.selectFrom('social_accounts').select('id').where('user_id', '=', uid).execute();
  for (const a of accts) await os(`/v1/social-accounts/${encodeURIComponent(a.id)}`, { method: 'DELETE' }).catch(() => {});
  for (const t of ['dm_log', 'dm_rules', 'social_posts', 'social_accounts']) await db.deleteFrom(t).where('user_id', '=', uid).execute();
}

// ---------- connect ----------
const tenantOf = (uid) => `u_${String(uid).replace(/[^A-Za-z0-9_-]/g, '')}`;
const signState = (p) => {
  const b = Buffer.from(JSON.stringify(p)).toString('base64url');
  return `${b}.${createHmac('sha256', STATE_KEY).update(b).digest('base64url')}`;
};
function readState(s) {
  const [b, m] = String(s || '').split('.');
  if (!b || !m) return null;
  const want = createHmac('sha256', STATE_KEY).update(b).digest();
  const got = Buffer.from(m, 'base64url');
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  const p = JSON.parse(Buffer.from(b, 'base64url').toString());
  return Date.now() - p.t < 30 * 60_000 ? p : null;
}

export async function connectUrl(uid, network, ret, publicUrl) {
  if (!NETWORKS.includes(network)) throw err(400, 'Unsupported network');
  const redirect = `${publicUrl}/social/callback?${new URLSearchParams({ s: signState({ u: uid, r: ret, n: network, t: Date.now() }) })}`;
  const body = { redirect_uri: redirect, tenant_id: tenantOf(uid) };
  if (network === 'instagram') body.scopes = IG_SCOPES;
  const r = await os(`/v1/social-networks/${network}/auth-url`, { method: 'POST', body });
  return r.data?.auth_url || r.auth_url;
}

/** Pulls this user's accounts from Outstand (by tenant) into our table. */
export async function syncAccounts(uid) {
  const r = await os(`/v1/social-accounts?${new URLSearchParams({ tenantId: tenantOf(uid) })}`);
  const list = Array.isArray(r.data) ? r.data : [];
  for (const a of list) {
    const row = { id: String(a.id), user_id: uid, network: a.network, username: a.username || null, nickname: a.nickname || null, active: a.isActive !== false };
    const owner = await db.selectFrom('social_accounts').select('user_id').where('id', '=', row.id).executeTakeFirst();
    if (owner && owner.user_id !== uid) continue; // never move an account between users
    await db.insertInto('social_accounts').values(row).onConflict((oc) => oc.column('id').doUpdateSet({ network: row.network, username: row.username, nickname: row.nickname, active: row.active })).execute();
  }
  return listAccounts(uid);
}

export const listAccounts = (uid) => db.selectFrom('social_accounts').selectAll().where('user_id', '=', uid).orderBy('connected_at').execute();

export async function finishConnect(q) {
  const st = readState(q.s);
  if (!st) throw err(400, 'This connection link expired. Try again from Curbside.');
  if (q.success === 'false' || q.error) throw err(400, q.error || 'The connection was cancelled.');
  if (q.session) {
    // LinkedIn / Facebook: pick the pages, then finalize.
    const p = await os(`/v1/social-accounts/pending/${encodeURIComponent(q.session)}`);
    const pages = p.data?.pages || p.data?.availablePages || [];
    const ids = pages.map((x) => x.id).filter(Boolean);
    if (ids.length) await os(`/v1/social-accounts/pending/${encodeURIComponent(q.session)}/finalize`, { method: 'POST', body: { selectedPageIds: ids } });
  }
  await syncAccounts(st.u);
  return st;
}

export async function disconnect(uid, id) {
  const a = await db.selectFrom('social_accounts').select('id').where('id', '=', id).where('user_id', '=', uid).executeTakeFirst();
  if (!a) throw err(404, 'Not found');
  await os(`/v1/social-accounts/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
  await db.deleteFrom('social_accounts').where('id', '=', id).execute();
  await db.deleteFrom('dm_rules').where('account_id', '=', id).execute();
}

// ---------- media + posts ----------
async function uploadMedia(item, i) {
  let bytes, type, name;
  if (item.dataUrl) {
    const m = /^data:([a-z]+\/[a-z0-9.+-]+);base64,(.+)$/i.exec(item.dataUrl);
    if (!m || !/^(image\/(jpeg|png)|video\/mp4)$/i.test(m[1])) throw err(400, 'Unsupported media');
    type = m[1].toLowerCase() === 'image/png' ? 'image/png' : m[1].toLowerCase();
    bytes = Buffer.from(m[2], 'base64');
  } else if (item.file) {
    bytes = item.file.bytes;
    type = item.file.type;
  } else throw err(400, 'Missing media');
  name = `curbside-${Date.now()}-${i + 1}.${type === 'video/mp4' ? 'mp4' : type === 'image/png' ? 'png' : 'jpg'}`;
  const up = await os('/v1/media/upload', { method: 'POST', body: { filename: name, content_type: type } });
  const put = await fetch(up.data.upload_url, { method: 'PUT', headers: { 'content-type': type }, body: bytes });
  if (!put.ok) throw err(502, `Upload failed (${put.status})`);
  const done = await os(`/v1/media/${encodeURIComponent(up.data.id)}/confirm`, { method: 'POST', body: { size: bytes.length } });
  return { url: done.data?.url || done.url, filename: name };
}

/**
 * kind: 'feed' (1 image), 'carousel' (2-20 images), 'reel' (1 MP4), 'story' (1 image or MP4)
 * media: [{ dataUrl }] or [{ file: { bytes, type } }] (a rendered reel read from disk)
 */
export async function createPost(uid, b, media) {
  const accounts = (Array.isArray(b.accountIds) ? b.accountIds : []).map(String).slice(0, 10);
  if (!accounts.length) throw err(400, 'Pick at least one account.');
  const owned = await db.selectFrom('social_accounts').select(['id', 'network']).where('user_id', '=', uid).where('id', 'in', accounts).execute();
  if (owned.length !== accounts.length) throw err(403, 'One of those accounts isn’t yours.');
  const kind = ['feed', 'carousel', 'reel', 'story'].includes(b.kind) ? b.kind : 'feed';
  if (!media.length) throw err(400, 'Add a photo or video.');
  if (kind === 'carousel' && (media.length < 2 || media.length > 20)) throw err(400, 'Carousels need 2 to 20 images.');
  const caption = String(b.caption || '').slice(0, 2200);
  let scheduledAt;
  if (b.scheduledAt) {
    const t = new Date(b.scheduledAt);
    if (Number.isNaN(t.getTime())) throw err(400, 'Bad date');
    if (t.getTime() > Date.now() + 30 * 864e5) throw err(400, 'You can schedule up to 30 days ahead.');
    if (t.getTime() > Date.now() + 60_000) scheduledAt = t.toISOString();
  }
  const uploaded = [];
  for (let i = 0; i < media.length; i++) uploaded.push(await uploadMedia(media[i], i));
  const containers = [{ content: kind === 'story' ? '' : caption, media: kind === 'feed' || kind === 'reel' || kind === 'story' ? uploaded.slice(0, 1) : uploaded }];
  if (b.firstComment) containers.push({ content: String(b.firstComment).slice(0, 2200) });
  const body = { containers, accounts };
  if (scheduledAt) body.scheduledAt = scheduledAt;
  const ig = {};
  if (kind === 'story') ig.publishAsStory = true;
  if (kind === 'reel' && b.shareToFeed === false) ig.shareToFeed = false;
  if (b.aiGenerated) ig.isAiGenerated = true; // Meta's AI label when a photo was virtually staged
  if (Object.keys(ig).length && owned.some((a) => a.network === 'instagram')) body.instagram = ig;
  const r = await os('/v1/posts/', { method: 'POST', body });
  const id = randomUUID();
  await db.insertInto('social_posts').values({
    id, user_id: uid, outstand_id: r.post?.id || null, kind, caption, accounts: JSON.stringify(accounts), media: JSON.stringify(uploaded),
    scheduled_at: scheduledAt || null, status: scheduledAt ? 'scheduled' : 'publishing', source: String(b.source || '').slice(0, 80) || null,
  }).execute();
  return getPost(uid, id);
}

export const getPost = (uid, id) => db.selectFrom('social_posts').selectAll().where('id', '=', id).where('user_id', '=', uid).executeTakeFirst();
export const listPosts = (uid) => db.selectFrom('social_posts').selectAll().where('user_id', '=', uid).orderBy('created_at', 'desc').limit(100).execute();

export async function cancelPost(uid, id) {
  const p = await getPost(uid, id);
  if (!p) throw err(404, 'Not found');
  if (p.status !== 'scheduled') throw err(400, 'Only scheduled posts can be cancelled.');
  if (p.outstand_id) await os(`/v1/posts/${encodeURIComponent(p.outstand_id)}`, { method: 'DELETE' });
  await db.updateTable('social_posts').set({ status: 'cancelled' }).where('id', '=', id).execute();
}

// ---------- auto-DM rules ----------
const normWords = (s) => ` ${String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
export const matches = (text, keywords) => keywords.some((k) => { const w = normWords(k).trim(); return w && normWords(text).includes(` ${w} `); });

export function cleanRule(b) {
  const keywords = (Array.isArray(b.keywords) ? b.keywords : String(b.keywords || '').split(','))
    .map((k) => String(k).trim().replace(/^#/, '').slice(0, 30)).filter(Boolean).slice(0, 5);
  if (!keywords.length) throw err(400, 'Add at least one keyword.');
  const message = String(b.message || '').trim().slice(0, 900);
  if (message.length < 2) throw err(400, 'Write the message people get.');
  return { keywords: JSON.stringify(keywords), message, page_id: b.pageId || null, account_id: b.accountId || null, post_id: b.postId || null, active: b.active !== false };
}

export const listRules = (uid) => db.selectFrom('dm_rules').selectAll().where('user_id', '=', uid).orderBy('created_at', 'desc').execute();
export const listDms = (uid) => db.selectFrom('dm_log').selectAll().where('user_id', '=', uid).orderBy('created_at', 'desc').limit(100).execute();

// ---------- webhooks ----------
export function verifySignature(raw, header) {
  if (!HOOK_SECRET) return process.env.NODE_ENV !== 'production'; // dev only: unsigned allowed
  const want = Buffer.from('sha256=' + createHmac('sha256', HOOK_SECRET).update(raw).digest('hex'));
  const got = Buffer.from(String(header || ''));
  return got.length === want.length && timingSafeEqual(got, want);
}

const dmHour = new Map();
function dmLimited(uid) {
  const now = Date.now();
  const arr = (dmHour.get(uid) || []).filter((t) => now - t < 3600_000);
  if (arr.length >= 200) return true;
  arr.push(now);
  dmHour.set(uid, arr);
  return false;
}

/** Stores the event once (Outstand retries) and handles it. Returns false for a duplicate. */
export async function handleWebhook(raw, publicUrl) {
  const evt = JSON.parse(raw);
  const id = createHash('sha256').update(raw).digest('hex');
  const dup = await db.insertInto('webhook_events').values({ id, event: String(evt.event || '') }).onConflict((oc) => oc.column('id').doNothing()).returning('id').executeTakeFirst();
  if (!dup) return false;
  const d = evt.data || {};
  if (evt.event === 'post.published' || evt.event === 'post.error') {
    const post = await db.selectFrom('social_posts').selectAll().where('outstand_id', '=', String(d.postId || '')).executeTakeFirst();
    if (post) {
      const results = d.socialAccounts || [];
      await db.updateTable('social_posts').set({ status: evt.event === 'post.published' ? 'published' : 'error', results: JSON.stringify(results), error: evt.event === 'post.error' ? String(d.error || d.message || 'Publishing failed').slice(0, 300) : null }).where('id', '=', post.id).execute();
      // Rules scoped to this post now know its Instagram/Facebook ids.
      const ids = results.map((r) => r.platformPostId).filter(Boolean).map(String);
      if (ids.length) await db.updateTable('dm_rules').set({ platform_post_ids: JSON.stringify(ids) }).where('post_id', '=', post.id).execute();
    }
  } else if (evt.event === 'account.token_expired') {
    await db.updateTable('social_accounts').set({ active: false }).where('id', '=', String(d.accountId || d.socialAccountId || '')).execute();
  } else if (evt.event === 'comment.received') {
    await onComment(d, publicUrl);
  }
  return true;
}

async function onComment(d, publicUrl) {
  const acct = await db.selectFrom('social_accounts').selectAll().where('id', '=', String(d.accountId || '')).executeTakeFirst();
  if (!acct || !d.commentId) return;
  if (d.parentCommentId) return; // top-level comments only
  if (acct.username && d.authorUsername && acct.username.toLowerCase() === String(d.authorUsername).toLowerCase()) return; // the agent's own replies
  const rules = await db.selectFrom('dm_rules').selectAll().where('user_id', '=', acct.user_id).where('active', '=', true).execute();
  const rule = rules.find((r) => (!r.account_id || r.account_id === acct.id)
    && (!r.post_id || (r.platform_post_ids || []).includes(String(d.platformPostId)))
    && matches(d.text, r.keywords || []));
  if (!rule) return;
  const claimed = await db.insertInto('dm_log').values({ comment_id: String(d.commentId), user_id: acct.user_id, rule_id: rule.id, account_id: acct.id, network: d.network, author: d.authorUsername || null, text: String(d.text || '').slice(0, 300), status: 'sending' })
    .onConflict((oc) => oc.column('comment_id').doNothing()).returning('comment_id').executeTakeFirst();
  if (!claimed) return; // one private reply per comment
  if (dmLimited(acct.user_id)) {
    await db.updateTable('dm_log').set({ status: 'skipped', error: 'Hourly limit reached' }).where('comment_id', '=', String(d.commentId)).execute();
    return;
  }
  let link = '';
  if (rule.page_id) {
    const pg = await db.selectFrom('pages').innerJoin('profiles', 'profiles.user_id', 'pages.user_id').select(['pages.slug', 'profiles.handle']).where('pages.id', '=', rule.page_id).where('pages.active', '=', true).executeTakeFirst();
    if (pg) link = `${publicUrl}/${pg.handle}/${pg.slug}`;
  }
  const content = `${rule.message.replace(/\{\{\s*username\s*\}\}/gi, d.authorUsername ? `@${d.authorUsername}` : 'there')}${link ? `\n\n${link}` : ''}`;
  const body = { social_account_id: acct.id, content };
  if (d.network === 'instagram') body.instagram = { comment_id: String(d.commentId), author_id: String(d.authorId || '') };
  else if (d.network === 'facebook') body.facebook = { comment_id: String(d.commentId) };
  else if (d.network === 'x') body.x = { comment_id: String(d.commentId) };
  else return db.updateTable('dm_log').set({ status: 'skipped', error: 'Network not supported' }).where('comment_id', '=', String(d.commentId)).execute();
  try {
    await os('/v1/conversations', { method: 'POST', body });
    await db.updateTable('dm_log').set({ status: 'sent' }).where('comment_id', '=', String(d.commentId)).execute();
    await db.updateTable('dm_rules').set({ sends: sql`sends + 1` }).where('id', '=', rule.id).execute();
  } catch (e) {
    await db.updateTable('dm_log').set({ status: 'failed', error: e.message.slice(0, 300) }).where('comment_id', '=', String(d.commentId)).execute();
  }
}

// Retention: DM log 90 days (as the privacy policy says), webhook dedupe keys 30 days.
setInterval(() => {
  const d90 = new Date(Date.now() - 90 * 864e5).toISOString();
  const d30 = new Date(Date.now() - 30 * 864e5).toISOString();
  db.deleteFrom('dm_log').where('created_at', '<', d90).execute().catch(() => {});
  db.deleteFrom('webhook_events').where('received_at', '<', d30).execute().catch(() => {});
}, 6 * 3600_000).unref();
