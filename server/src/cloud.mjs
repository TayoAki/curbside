// Each account's workspace in the cloud: the app's data (brand kit, listings, posts, designs, reels)
// as one JSON document with a revision number, plus the photos and videos it points at.
// Every row and file belongs to exactly one user; nothing is shared between accounts.
import { randomBytes } from 'node:crypto';
import { mkdirSync, statSync } from 'node:fs';
import { readFile, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { sql } from 'kysely';

import { db } from './db.mjs';

const FILES_DIR = process.env.FILES_DIR || (process.env.REEL_DIR ? join(process.env.REEL_DIR, '..', 'files') : join(process.cwd(), '.data', 'files'));
const MAX_STATE = 6_000_000; // bytes of JSON (photos are uploaded separately)
const MAX_FILE = 60_000_000;
const QUOTA = Number(process.env.USER_FILE_QUOTA_MB || 3000) * 1_000_000;
const err = (status, message) => Object.assign(new Error(message), { status });

// Photos and videos go to the S3-compatible bucket (Railway "media") when it's configured; local disk in development.
const S3_BUCKET = process.env.S3_BUCKET || '';
const s3 = S3_BUCKET
  ? new S3Client({
      endpoint: process.env.S3_ENDPOINT, region: process.env.S3_REGION || 'auto', forcePathStyle: process.env.S3_URL_STYLE === 'path',
      credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID || '', secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '' },
    })
  : null;
export const storage = s3 ? 'bucket' : 'disk';
const key = (name) => `u/${name}`;
async function putBlob(name, buf, type) {
  if (s3) await s3.send(new PutObjectCommand({ Bucket: S3_BUCKET, Key: key(name), Body: buf, ContentType: type, CacheControl: 'public, max-age=31536000, immutable' }));
  else await writeFile(join(FILES_DIR, name), buf);
}
async function dropBlob(name) {
  if (s3) await s3.send(new DeleteObjectCommand({ Bucket: S3_BUCKET, Key: key(name) })).catch(() => {});
  else await unlink(join(FILES_DIR, name)).catch(() => {});
}
/** Reads a stored file, optionally a byte range. Returns { body: Buffer, size, type, range? } or null. */
export async function readBlob(name, range) {
  if (!/^[A-Za-z0-9_-]{24}\.(jpg|png|webp|heic|mp4|mov|mp3|m4a)$/.test(name)) return null;
  const type = TYPE_OF[name.split('.').pop()];
  if (s3) {
    try {
      const r = await s3.send(new GetObjectCommand({ Bucket: S3_BUCKET, Key: key(name), Range: range ? `bytes=${range[0]}-${range[1] ?? ''}` : undefined }));
      const body = Buffer.from(await r.Body.transformToByteArray());
      const total = r.ContentRange ? Number(r.ContentRange.split('/')[1]) : body.length;
      return { body, size: total, type, range: r.ContentRange ? [range[0], range[0] + body.length - 1] : null };
    } catch (e) {
      if (e.name === 'NoSuchKey' || e.$metadata?.httpStatusCode === 404 || e.$metadata?.httpStatusCode === 416) return null;
      throw e;
    }
  }
  try {
    const p = join(FILES_DIR, name);
    const size = statSync(p).size;
    const buf = await readFile(p);
    if (!range) return { body: buf, size, type, range: null };
    const end = Math.min(range[1] ?? size - 1, size - 1);
    if (range[0] > end) return null;
    return { body: buf.subarray(range[0], end + 1), size, type, range: [range[0], end] };
  } catch {
    return null;
  }
}

const MIME = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a' };
const TYPE_OF = Object.fromEntries(Object.entries(MIME).map(([k, v]) => [v, k]));

export async function migrateCloud() {
  await db.schema.createTable('user_state').ifNotExists()
    .addColumn('user_id', 'text', (c) => c.primaryKey())
    .addColumn('data', 'jsonb', (c) => c.notNull())
    .addColumn('rev', 'integer', (c) => c.notNull())
    .addColumn('updated_at', 'timestamptz', (c) => c.defaultTo(sql`now()`))
    .execute();
  await db.schema.createTable('user_files').ifNotExists()
    .addColumn('name', 'text', (c) => c.primaryKey())
    .addColumn('user_id', 'text', (c) => c.notNull())
    .addColumn('mime', 'text', (c) => c.notNull())
    .addColumn('bytes', 'integer', (c) => c.notNull())
    .addColumn('created_at', 'timestamptz', (c) => c.defaultTo(sql`now()`))
    .execute();
  await db.schema.createIndex('user_files_user').ifNotExists().on('user_files').column('user_id').execute();
  if (!s3) mkdirSync(FILES_DIR, { recursive: true });
}

export async function getState(uid, q = db) {
  const r = await q.selectFrom('user_state').select(['data', 'rev', 'updated_at']).where('user_id', '=', uid).executeTakeFirst();
  return r ? { data: typeof r.data === 'string' ? JSON.parse(r.data) : r.data, rev: r.rev, updatedAt: r.updated_at } : { data: null, rev: 0, updatedAt: null };
}

/** Saves only if the caller saw the latest revision; otherwise returns the current one so the app can merge. */
export async function putState(uid, data, baseRev) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw err(400, 'Bad data');
  const json = JSON.stringify(data);
  if (json.length > MAX_STATE) throw err(413, 'Your workspace is too large to save. Remove some photos and try again.');
  return db.transaction().execute(async (tx) => {
    const cur = await tx.selectFrom('user_state').select('rev').where('user_id', '=', uid).forUpdate().executeTakeFirst();
    const rev = cur?.rev ?? 0;
    if (Number(baseRev) !== rev) return { conflict: true, ...(await getState(uid, tx)) };
    if (cur) await tx.updateTable('user_state').set({ data: json, rev: rev + 1, updated_at: new Date().toISOString() }).where('user_id', '=', uid).execute();
    else await tx.insertInto('user_state').values({ user_id: uid, data: json, rev: 1 }).execute();
    return { conflict: false, rev: rev + 1 };
  });
}

/** Stores one photo or video. Names are random, so a file URL is only known to its owner's devices. */
export async function saveFile(uid, dataUrl) {
  const m = /^data:([\w/.+-]+);base64,(.+)$/s.exec(String(dataUrl || ''));
  if (!m || !MIME[m[1]]) throw err(400, 'Unsupported file');
  const buf = Buffer.from(m[2], 'base64');
  if (!buf.length || buf.length > MAX_FILE) throw err(413, 'That file is too large.');
  const used = await db.selectFrom('user_files').select(db.fn.sum('bytes').as('b')).where('user_id', '=', uid).executeTakeFirst();
  if (Number(used?.b || 0) + buf.length > QUOTA) throw err(413, 'Your storage is full. Delete some listings or reels to make room.');
  const name = `${randomBytes(18).toString('base64url')}.${MIME[m[1]]}`;
  await putBlob(name, buf, m[1]);
  await db.insertInto('user_files').values({ name, user_id: uid, mime: m[1], bytes: buf.length }).execute();
  return name;
}


export async function deleteCloud(uid) {
  const files = await db.selectFrom('user_files').select('name').where('user_id', '=', uid).execute();
  for (const f of files) await dropBlob(f.name);
  await db.deleteFrom('user_files').where('user_id', '=', uid).execute();
  await db.deleteFrom('user_state').where('user_id', '=', uid).execute();
}

/** Removes files the workspace no longer points at (deleted listings, replaced photos). Runs after saves. */
export async function pruneFiles(uid, data) {
  const json = JSON.stringify(data);
  const files = await db.selectFrom('user_files').select(['name', 'created_at']).where('user_id', '=', uid).execute();
  const hourAgo = Date.now() - 3600_000; // keep fresh uploads that a save hasn't referenced yet
  for (const f of files) {
    if (json.includes(f.name) || new Date(f.created_at).getTime() > hourAgo) continue;
    await dropBlob(f.name);
    await db.deleteFrom('user_files').where('name', '=', f.name).execute();
  }
}
