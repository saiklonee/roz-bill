import { expect, test } from 'vitest';
import { cleanPhone, newShopSchema } from '../lib/new-shop.ts';

test.each([
  ['98765 43210', '9876543210'],
  ['+91 98765-43210', '9876543210'],
  ['09876543210', '9876543210'],
  ['9198765432', '9198765432'],
  ['12345', '12345'],
])('the phone number %s becomes %s', (typed, clean) => {
  expect(cleanPhone(typed)).toBe(clean);
});

test.each([
  ['', true],
  ['ramesh@upi', true],
  ['98765.shop@okaxis', true],
  ['ramesh', false],
  ['ramesh@', false],
  ['ramesh@upi&am=1', false],
])('the UPI ID "%s": %s', (upiId, good) => {
  expect(newShopSchema.shape.upiId.safeParse(upiId).success).toBe(good);
});
