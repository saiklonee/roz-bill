import { describe, expect, test } from 'vitest';
import { billTotals } from '../lib/rules/bill-totals.ts';
import {
  formatMoney,
  lineAmount,
  toPaise,
  toQuantity,
} from '../lib/rules/money.ts';
import { shopDay } from '../lib/rules/shop-day.ts';

test.each([
  ['two pieces', 3000, 'piece', 2, 6000],
  ['250 g', 4800, 'kg', 250, 1200],
  ['1.5 litre', 6000, 'litre', 1500, 9000],
  ['half a paisa goes up', 4850, 'kg', 250, 1213],
  ['less than half goes down', 4801, 'kg', 250, 1200],
  ['a very large amount stays exact', 99_999_999, 'kg', 99_999, 9_999_899_900],
] as const)('lineAmount: %s', (_, price, unit, quantity, amount) => {
  expect(lineAmount(price, unit, quantity)).toBe(amount);
});

test.each([
  [0, '₹0'],
  [1400, '₹14'],
  [1250, '₹12.50'],
  [1205, '₹12.05'],
  [102000, '₹1,020'],
  [10000000, '₹1,00,000'],
  [-5000, '-₹50'],
  [-50, '-₹0.50'],
])('formatMoney: %i is %s', (paise, text) => {
  expect(formatMoney(paise)).toBe(text);
});

test('typed money becomes whole paise', () => {
  expect(['14', '14.5', '1.15', '₹1,020', '.5'].map(toPaise)).toEqual([
    1400, 1450, 115, 102000, 50,
  ]);
  for (const wrong of ['', '.', '-5', '1.234', 'abc', '99999999', '1e3']) {
    expect(toPaise(wrong), wrong).toBeUndefined();
  }
});

test('typed quantity becomes whole pieces or grams', () => {
  expect(toQuantity('3', 'piece')).toBe(3);
  expect(toQuantity('1.5', 'piece')).toBeUndefined();
  expect(toQuantity('1.5', 'kg')).toBe(1500);
  expect(toQuantity('0.25', 'litre')).toBe(250);
});

describe('billTotals', () => {
  const sugar = { pricePaise: 4850, unit: 'kg', quantity: 250 } as const;
  const milk = { pricePaise: 3000, unit: 'piece', quantity: 2 } as const;

  test('rounds the total to the nearest rupee', () => {
    // 60.00 + 12.13 = 72.13
    expect(billTotals([milk, sugar])).toEqual({
      subtotalPaise: 7213,
      discountPaise: 0,
      roundOffPaise: -13,
      totalPaise: 7200,
    });
    expect(billTotals([{ ...milk, pricePaise: 1025 }])).toMatchObject({
      roundOffPaise: 50,
      totalPaise: 2100,
    });
  });

  test('takes the discount off before rounding', () => {
    expect(billTotals([milk], 1000).totalPaise).toBe(5000);
    expect(billTotals([milk], 6000).totalPaise).toBe(0);
  });

  test('refuses a discount that is larger than the bill', () => {
    expect(() => billTotals([milk], 6001)).toThrow(RangeError);
    expect(() => billTotals([milk], -1)).toThrow(RangeError);
  });
});

test('the shop day changes at 4:00 in India', () => {
  expect(shopDay(new Date('2027-01-01T03:59:00+05:30'))).toBe('2026-12-31');
  expect(shopDay(new Date('2027-01-01T04:00:00+05:30'))).toBe('2027-01-01');
});
