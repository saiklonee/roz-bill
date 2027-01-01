import { z } from 'zod';
import { itemName, itemPaise, itemQuantity } from './item.ts';
import { lineFields } from './rules/bill-checks.ts';
import type { Match } from './rules/match-item.ts';
import { units } from './rules/money.ts';
import type { Language } from './words/language.ts';

/**
 * What the model answers. Numbers are text, exactly as they are on the paper: 1.15 as a decimal
 * number is not exact, and money never is one here.
 */
export const readingSchema = z.object({
  isReadable: z.boolean(),
  supplier: z.string().nullable(),
  number: z.string().nullable(),
  total: z.string().nullable(),
  lines: z.array(
    z.object({
      name: z.string(),
      quantity: z.string().nullable(),
      unit: z.enum(units),
      cost: z.string().nullable(),
      amount: z.string().nullable(),
      unsure: z.array(z.enum(lineFields)),
    }),
  ),
});
export type Reading = z.infer<typeof readingSchema>;

export const mostLines = 100;

/** What the owner confirms. Only this changes stock and costs, never the answer of the model. */
export const confirmedBillSchema = z.object({
  id: z.uuid(),
  supplier: z.string().trim().max(80),
  number: z.string().trim().max(40),
  /** The owner saw that this bill was added before, and wants it again. */
  isAgain: z.boolean(),
  lines: z
    .array(
      z.object({
        /** As it is on the paper, to remember it. */
        nameOnBill: z.string().max(200),
        itemId: z.uuid(),
        /** Only when the item is new in this shop. */
        newItem: z
          .object({
            name: itemName,
            unit: z.enum(units),
            pricePaise: itemPaise,
          })
          .nullable(),
        quantity: itemQuantity.min(1),
        costPaise: itemPaise,
      }),
    )
    .min(1)
    .max(mostLines),
});
export type ConfirmedBill = z.infer<typeof confirmedBillSchema>;

/** A bill that was read and waits for the owner. */
export interface BillToCheck {
  id: string;
  isConfirmed: boolean;
  reading: Reading;
  /** One for each line. */
  matches: (Match | undefined)[];
  seenBefore: boolean;
}

/** What the demo shop reads instead of a photo. Two lines need a check, to show what that is. */
export const sampleReading = (language: Language): Reading => ({
  isReadable: true,
  supplier: { en: 'Shree Ganesh Traders', hi: 'श्री गणेश ट्रेडर्स' }[language],
  number: '1487',
  total: '3344',
  lines: [
    {
      name: { en: 'Glucose biscuits', hi: 'ग्लूकोज़ बिस्कुट' }[language],
      quantity: '48',
      unit: 'piece',
      cost: '8.50',
      amount: '408',
      unsure: [],
    },
    {
      name: { en: 'Sugar', hi: 'चीनी' }[language],
      quantity: '25',
      unit: 'kg',
      cost: '42',
      amount: '1050',
      unsure: [],
    },
    {
      name: { en: 'Toor dal loose', hi: 'तूर दाल खुली' }[language],
      quantity: '10',
      unit: 'kg',
      cost: '138',
      amount: '1380',
      unsure: [],
    },
    {
      // 12 × 12.50 is 150, not 180, so one of the three is wrong.
      name: { en: 'Noodles', hi: 'नूडल्स' }[language],
      quantity: '12',
      unit: 'piece',
      cost: '12.50',
      amount: '180',
      unsure: [],
    },
    {
      name: { en: 'Mustard oil 500 ml', hi: 'सरसों का तेल 500 ml' }[language],
      quantity: '4',
      unit: 'piece',
      cost: '81.50',
      amount: '326',
      unsure: ['name'],
    },
  ],
});
