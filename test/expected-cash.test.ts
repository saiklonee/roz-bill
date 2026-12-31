import { expect, test } from 'vitest';
import { expectedCash, type DayCash } from '../lib/rules/expected-cash.ts';

const nothing: DayCash = {
  openingPaise: 0,
  billsPaise: 0,
  udhaarPaise: 0,
  inPaise: 0,
  outPaise: 0,
  refundsPaise: 0,
};

test.each([
  ['openingPaise', 100],
  ['billsPaise', 100],
  ['udhaarPaise', 100],
  ['inPaise', 100],
  ['outPaise', -100],
  ['refundsPaise', -100],
] as const)('%s changes the drawer by %i', (line, change) => {
  expect(expectedCash({ ...nothing, [line]: 100 })).toBe(change);
});

test('a day with everything in it', () => {
  // Opening ₹500, cash bills ₹1,000, udhaar paid back ₹100, a supplier paid ₹400.
  expect(
    expectedCash({
      ...nothing,
      openingPaise: 50000,
      billsPaise: 100000,
      udhaarPaise: 10000,
      outPaise: 40000,
    }),
  ).toBe(120000);
});
