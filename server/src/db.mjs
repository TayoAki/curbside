import { Kysely, PostgresDialect } from 'kysely';

/** Postgres on Railway (DATABASE_URL); an embedded PGlite file locally so dev needs no database server. */
async function makeDialect() {
  if (process.env.DATABASE_URL) {
    const { default: pg } = await import('pg');
    const ssl = /sslmode=require/.test(process.env.DATABASE_URL) ? { rejectUnauthorized: false } : undefined;
    return new PostgresDialect({ pool: new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10, ssl }) });
  }
  const { PGlite } = await import('@electric-sql/pglite');
  const { PGliteDialect } = await import('kysely-pglite-dialect');
  return new PGliteDialect(new PGlite(process.env.PGLITE_DIR || './.data/pglite'));
}

export const dialect = await makeDialect();
export const db = new Kysely({ dialect });
