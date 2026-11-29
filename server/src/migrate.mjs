import { migrateCloud } from './cloud.mjs';
import { getMigrations } from 'better-auth/db/migration';
import { sql } from 'kysely';

import { authOptions } from './auth.mjs';
import { db } from './db.mjs';
import { migrateInstagram } from './instagram.mjs';
import { migrateOutstand } from './outstand.mjs';

export async function migrate() {
  const { runMigrations } = await getMigrations(authOptions);
  await runMigrations();

  await db.schema
    .createTable('profiles').ifNotExists()
    .addColumn('user_id', 'text', (c) => c.primaryKey())
    .addColumn('handle', 'text', (c) => c.unique().notNull())
    .addColumn('name', 'text').addColumn('brokerage', 'text').addColumn('phone', 'text').addColumn('email', 'text')
    .addColumn('license', 'text').addColumn('market', 'text').addColumn('color', 'text').addColumn('bio', 'text')
    .addColumn('headshot', 'text')
    .addColumn('links', 'jsonb', (c) => c.defaultTo(sql`'[]'::jsonb`))
    .addColumn('updated_at', 'timestamptz', (c) => c.defaultTo(sql`now()`))
    .execute();

  await db.schema
    .createTable('pages').ifNotExists()
    .addColumn('id', 'text', (c) => c.primaryKey())
    .addColumn('user_id', 'text', (c) => c.notNull())
    .addColumn('slug', 'text', (c) => c.notNull())
    .addColumn('kind', 'text', (c) => c.notNull())
    .addColumn('title', 'text', (c) => c.notNull())
    .addColumn('subtitle', 'text')
    .addColumn('content', 'jsonb', (c) => c.notNull())
    .addColumn('active', 'boolean', (c) => c.defaultTo(true))
    .addColumn('created_at', 'timestamptz', (c) => c.defaultTo(sql`now()`))
    .addColumn('updated_at', 'timestamptz', (c) => c.defaultTo(sql`now()`))
    .addUniqueConstraint('pages_user_slug', ['user_id', 'slug'])
    .execute();

  await db.schema
    .createTable('leads').ifNotExists()
    .addColumn('id', 'text', (c) => c.primaryKey())
    .addColumn('user_id', 'text', (c) => c.notNull())
    .addColumn('page_id', 'text')
    .addColumn('name', 'text').addColumn('email', 'text').addColumn('phone', 'text').addColumn('message', 'text')
    .addColumn('answers', 'jsonb', (c) => c.defaultTo(sql`'{}'::jsonb`))
    .addColumn('status', 'text', (c) => c.defaultTo('new'))
    .addColumn('consent', 'boolean', (c) => c.defaultTo(false))
    .addColumn('created_at', 'timestamptz', (c) => c.defaultTo(sql`now()`))
    .execute();
  await sql`ALTER TABLE pages ADD COLUMN IF NOT EXISTS image text`.execute(db);
  await sql`ALTER TABLE pages ADD COLUMN IF NOT EXISTS views integer DEFAULT 0`.execute(db);
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS notes text`.execute(db);
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS consent_text text`.execute(db);
  await db.schema.createIndex('leads_user_created').ifNotExists().on('leads').columns(['user_id', 'created_at']).execute();

  await db.schema
    .createTable('strategy').ifNotExists()
    .addColumn('user_id', 'text', (c) => c.notNull())
    .addColumn('kind', 'text', (c) => c.notNull())
    .addColumn('period', 'text', (c) => c.notNull())
    .addColumn('data', 'jsonb', (c) => c.notNull())
    .addColumn('created_at', 'timestamptz', (c) => c.defaultTo(sql`now()`))
    .addPrimaryKeyConstraint('strategy_pk', ['user_id', 'kind', 'period'])
    .execute();

  await migrateInstagram();
  await migrateOutstand();
  await migrateCloud();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await migrate();
  console.log('Migrations complete');
  process.exit(0);
}
