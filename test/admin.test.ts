import { expect, test, vi } from 'vitest';
import { isAdmin } from '../server/admin.ts';

test('only the checked email from the environment is admin', () => {
  const person = { email: 'Me@example.com', emailVerified: true };
  vi.stubEnv('ADMIN_EMAIL', '');
  expect(isAdmin(person)).toBe(false);
  expect(isAdmin({ email: '', emailVerified: true })).toBe(false);
  vi.stubEnv('ADMIN_EMAIL', 'me@example.com');
  expect(isAdmin(person)).toBe(true);
  expect(isAdmin({ ...person, emailVerified: false })).toBe(false);
  expect(isAdmin({ ...person, email: 'me@example.org' })).toBe(false);
  expect(isAdmin(undefined)).toBe(false);
  vi.unstubAllEnvs();
});
