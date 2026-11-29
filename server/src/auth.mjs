import { expo } from '@better-auth/expo';
import { betterAuth } from 'better-auth';
import { bearer } from 'better-auth/plugins';

import { deleteCloud } from './cloud.mjs';
import { db, dialect } from './db.mjs';
import { deleteInstagram } from './instagram.mjs';
import { deleteSocial } from './outstand.mjs';

export const PUBLIC_URL = (process.env.PUBLIC_URL || `http://localhost:${process.env.PORT || 8787}`).replace(/\/$/, '');
const webOrigins = (process.env.WEB_ORIGINS || 'http://localhost:8081,http://localhost:8090').split(',').map((s) => s.trim()).filter(Boolean);

const social = {};
if (process.env.APPLE_CLIENT_ID && process.env.APPLE_CLIENT_SECRET) {
  social.apple = { clientId: process.env.APPLE_CLIENT_ID, clientSecret: process.env.APPLE_CLIENT_SECRET, appBundleIdentifier: process.env.APPLE_APP_BUNDLE_ID };
}
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  social.google = { clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET };
}

const SECRET = process.env.BETTER_AUTH_SECRET || '';
if (process.env.NODE_ENV === 'production' && (SECRET.length < 32 || SECRET.includes('${{'))) {
  console.error('BETTER_AUTH_SECRET must be at least 32 random characters. Set it in Railway variables.');
  process.exit(1);
}

export const authOptions = {
  appName: 'Curbside',
  baseURL: PUBLIC_URL,
  secret: process.env.BETTER_AUTH_SECRET || (process.env.NODE_ENV === 'production' ? undefined : 'dev-only-secret-change-me-0123456789'),
  database: { dialect, type: 'postgres' },
  emailAndPassword: { enabled: true, minPasswordLength: 8, autoSignIn: true },
  socialProviders: social,
  user: {
    deleteUser: {
      enabled: true,
      // App Store 5.1.1(v): deleting the account deletes everything tied to it.
      beforeDelete: async (user) => {
        await db.deleteFrom('leads').where('user_id', '=', user.id).execute();
        await db.deleteFrom('pages').where('user_id', '=', user.id).execute();
        await db.deleteFrom('strategy').where('user_id', '=', user.id).execute();
        await db.deleteFrom('profiles').where('user_id', '=', user.id).execute();
        await deleteInstagram(user.id);
        await deleteSocial(user.id).catch((e) => console.error('delete social', e.message));
        await deleteCloud(user.id);
      },
    },
  },
  trustedOrigins: ['curbside://', 'curbside://*', ...webOrigins, ...(process.env.NODE_ENV === 'development' ? ['exp://**'] : [])],
  plugins: [bearer(), expo()],
};

export const auth = betterAuth(authOptions);

/** Session from either the Authorization: Bearer header (app + web) or cookies. */
export async function sessionFrom(req) {
  try {
    return await auth.api.getSession({ headers: req.headers });
  } catch {
    return null;
  }
}
