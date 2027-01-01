import { expect, test } from 'vitest';
import { fieldsToCheck, type ReadLine } from '../lib/rules/bill-checks.ts';
import { matchItem, nameKey } from '../lib/rules/match-item.ts';
import { scoreReading, type RightBill } from '../lib/rules/score-reading.ts';
import type { Reading } from '../lib/supplier-bill.ts';

/** 12 packets for ₹12.50 each are ₹150. */
const line = (changes: Partial<ReadLine> = {}): ReadLine => ({
  unit: 'piece',
  quantity: 12,
  costPaise: 1250,
  amountPaise: 15_000,
  unsure: [],
  ...changes,
});
const sums = ['quantity', 'cost', 'amount'];

test.each<[string, Partial<ReadLine>, string[]]>([
  ['everything fits', {}, []],
  ['the amount is wrong', { amountPaise: 18_000 }, sums],
  ['99 paise apart is rounding', { amountPaise: 15_099 }, []],
  ['a full rupee apart is not', { amountPaise: 15_100 }, sums],
  ['a rupee too little', { amountPaise: 14_900 }, sums],
  [
    'loose goods, in grams',
    { unit: 'kg', quantity: 2500, costPaise: 4200, amountPaise: 10_500 },
    [],
  ],
  ['no quantity', { quantity: undefined }, ['quantity']],
  ['a quantity of nothing', { quantity: 0 }, ['quantity']],
  ['no cost', { costPaise: undefined }, ['cost']],
  ['no amount', { amountPaise: undefined }, ['amount']],
  ['the model was not sure of the name', { unsure: ['name'] }, ['name']],
  ['free goods', { costPaise: 0, amountPaise: 0 }, []],
])('a line: %s', (_, changes, fields) => {
  expect([...fieldsToCheck([line(changes)]).lines[0]!].sort()).toEqual(
    [...fields].sort(),
  );
});

test.each([
  ['the lines are the total', [line(), line()], 30_000, false],
  ['the supplier rounded it', [line(), line()], 30_050, false],
  ['a line is missing', [line()], 30_000, true],
  ['there is no total', [line()], undefined, true],
  [
    'an amount is missing',
    [line(), line({ amountPaise: undefined })],
    30_000,
    true,
  ],
] as const)('the total: %s', (_, lines, total, check) => {
  expect(fieldsToCheck([...lines], total).total).toBe(check);
});

const items = [
  { id: 'parle', name: 'Parle-G' },
  { id: 'sugar', name: 'Sugar' },
  { id: 'toor', name: 'Toor dal' },
  { id: 'milk', name: 'Milk 500 ml' },
  { id: 'dal', name: 'तूर दाल' },
];

test.each([
  ['the same name', 'SUGAR', { itemId: 'sugar', isGuess: false }],
  ['other signs', ' parle  g ', { itemId: 'parle', isGuess: false }],
  ['alike', 'PARLE-G 10/-', { itemId: 'parle', isGuess: true }],
  ['alike in Hindi', 'तूर दाल खुली', { itemId: 'dal', isGuess: true }],
  ['chosen last time', 'Shakkar loose', { itemId: 'sugar', isGuess: false }],
  ['another size', 'Milk 1 L', { itemId: 'milk', isGuess: true }],
  ['only the size is the same', 'Mustard oil 500 ml', undefined],
  ['half of the name', 'Moong dal', undefined],
  ['only a size', '500 ml', undefined],
  ['no name', '', undefined],
])('matchItem: %s', (_, name, match) => {
  const chosen = new Map([[nameKey('SHAKKAR (loose)'), 'sugar']]);
  expect(matchItem(name, items, chosen)).toEqual(match);
});

const right = {
  supplier: 'Ganesh Traders',
  number: '14',
  total: '250',
  lines: [
    {
      name: 'Soap',
      quantity: '12',
      unit: 'piece',
      cost: '12.50',
      amount: '150',
    },
    { name: 'Sugar', quantity: '2.5', unit: 'kg', cost: '40', amount: '100' },
  ] satisfies RightBill['lines'],
};
const read = (lines: RightBill['lines']): Reading => ({
  ...right,
  isReadable: true,
  lines: lines.map((one) => ({ ...one, unsure: [] })),
});
const wrong = (score: ReturnType<typeof scoreReading>) =>
  score.fields.filter((one) => !one.isRight).map((one) => one.field);

test('measure-ai counts what is wrong, missing and made up', () => {
  const [soap, sugar] = right.lines;
  const all = scoreReading(read(right.lines), right);
  expect([wrong(all), all.missed, all.madeUp]).toEqual([[], 0, 0]);

  // The first line is missing, and the second is still compared with the right one.
  const one = scoreReading(read([sugar!]), right);
  expect(wrong(one)).toEqual(['name', 'quantity', 'cost', 'amount']);
  expect(one.missed).toBe(0);

  // A wrong number breaks the sum and is marked. A wrong name is not.
  const bad = scoreReading(
    read([{ ...soap!, amount: '180' }, { ...sugar!, name: 'Salt' }, soap!]),
    right,
  );
  expect(wrong(bad)).toEqual(['name']);
  expect([bad.missed, bad.madeUp]).toEqual([1, 1]);

  expect(wrong(scoreReading(undefined, right))).toHaveLength(11);
});
