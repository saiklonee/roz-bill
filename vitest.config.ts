import { defineConfig } from 'vitest/config';
import { appUrl } from './test/make-database.ts';

/** "npm run test:mine" runs the tests of the parts marked "I write this". They fail until that part is written. */
const mine = process.env.npm_lifecycle_event === 'test:mine';

export default defineConfig({
  test: {
    include: [mine ? 'test/mine/*.test.ts' : 'test/*.test.ts'],
    setupFiles: './test/setup.ts',
    env: { DATABASE_URL: appUrl('rozbill_test') },
    // One database for all files, so one after the other.
    fileParallelism: false,
  },
});
