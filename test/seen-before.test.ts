import { expect, test } from 'vitest';
import { decide, printOf } from '../server/seen-before.ts';

const now = { kind: 'bill.create', content_hash: printOf({ total: 100 }) };

test('an id that never came before is new', () => {
  expect(decide(now, undefined)).toBe('new');
});

test('the same id with the same content was done already', () => {
  expect(decide(now, { ...now })).toBe('same');
});

test('the same id with other content, or of another kind, is different', () => {
  const other = { ...now, content_hash: printOf({ total: 200 }) };
  expect(decide(now, other)).toBe('different');
  expect(decide(now, { ...now, kind: 'bill.cancel' })).toBe('different');
});
