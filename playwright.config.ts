import { defineConfig, devices } from '@playwright/test';
import { appUrl } from './test/make-database';

const port = 3100;
const baseURL = `http://localhost:${port}`;

// For the site and for the tests, which make their own logins. Nothing here is real, and
// no test reaches Google.
const env = {
  DATABASE_URL: appUrl('rozbill_e2e'),
  BETTER_AUTH_SECRET: 'only-for-the-tests-on-this-computer',
  BETTER_AUTH_URL: baseURL,
  GOOGLE_CLIENT_ID: 'test-client',
  GOOGLE_CLIENT_SECRET: 'test-only',
  // Empty, so a key in .env is never used here and no test costs money.
  ANTHROPIC_API_KEY: '',
  ADMIN_EMAIL: 'admin@example.com',
};
Object.assign(process.env, env);

export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/setup.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  use: { baseURL },
  projects: [
    {
      name: 'phone',
      use: { ...devices['Pixel 7'], viewport: { width: 360, height: 740 } },
    },
    {
      name: 'computer',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
      },
    },
  ],
  // Serves the built site, so run "npm run build" first.
  webServer: {
    command: `npx next start --port ${port}`,
    // A page without the database: the tests make that one after the site has started.
    url: `${baseURL}/privacy`,
    env,
  },
});
