import { betterAuth, type BetterAuthOptions } from 'better-auth';
import { nextCookies } from 'better-auth/next-js';
import { getPool } from './db.ts';

const day = 24 * 60 * 60;

/** Without these the demo shop still works, and the login page says that it is not ready. */
export const loginIsReady = () =>
  !!process.env.DATABASE_URL &&
  !!process.env.BETTER_AUTH_SECRET &&
  !!process.env.GOOGLE_CLIENT_ID &&
  !!process.env.GOOGLE_CLIENT_SECRET;

/** Better Auth reads its secret and the address of the app from .env by itself. */
export const authOptions = () =>
  ({
    database: getPool(),
    socialProviders: {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID!,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        // Only the name and the email are kept.
        mapProfileToUser: () => ({ image: undefined }),
      },
    },
    // Ends after 90 days without the app. Every day on which a phone sends or fetches
    // something makes it longer: see apiMember.
    session: { modelName: 'sessions', expiresIn: 90 * day },
    user: { modelName: 'users' },
    account: { modelName: 'accounts', encryptOAuthTokens: true },
    verification: { modelName: 'verifications' },
    advanced: { database: { generateId: 'uuid' } },
  }) satisfies BetterAuthOptions;

const makeAuth = () =>
  betterAuth({ ...authOptions(), plugins: [nextCookies()] });

let auth: ReturnType<typeof makeAuth> | undefined;

/** Made at the first use, so the app can be built without a database. */
export const getAuth = () => (auth ??= makeAuth());
