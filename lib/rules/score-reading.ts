import type { Reading } from '../supplier-bill.ts';
import { fieldsToCheck, lineFields, type LineField } from './bill-checks.ts';
import { nameKey } from './match-item.ts';
import { toPaise, toQuantity } from './money.ts';

type Line = Reading['lines'][0];
/** The right answer, written by hand. */
export type RightBill = Pick<Reading, 'supplier' | 'number' | 'total'> & {
  lines: Omit<Line, 'unsure'>[];
};

const isSameName = (a: string | null, b: string | null) =>
  nameKey(a ?? '') === nameKey(b ?? '');
const isSameMoney = (a: string | null, b: string | null) =>
  toPaise(a ?? '') === toPaise(b ?? '');

const isRight: Record<
  LineField,
  (read: RightBill['lines'][0], right: RightBill['lines'][0]) => boolean
> = {
  name: (read, right) => isSameName(read.name, right.name),
  quantity: (read, right) =>
    read.unit === right.unit &&
    toQuantity(read.quantity ?? '', read.unit) ===
      toQuantity(right.quantity ?? '', right.unit),
  cost: (read, right) => isSameMoney(read.cost, right.cost),
  amount: (read, right) => isSameMoney(read.amount, right.amount),
};

/**
 * Compares what the model read with the right answer. "missed" are the dangerous ones: a wrong
 * field without "please check", and a line that is not on the paper at all.
 */
export function scoreReading(read: Reading | undefined, right: RightBill) {
  const fields: { field: string; isRight: boolean }[] = [
    {
      field: 'supplier',
      isRight: !!read && isSameName(read.supplier, right.supplier),
    },
    {
      field: 'number',
      isRight: !!read && isSameName(read.number, right.number),
    },
    { field: 'total', isRight: !!read && isSameMoney(read.total, right.total) },
  ];
  let missed = 0;
  const lines = read?.lines ?? [];
  const checks = fieldsToCheck(
    lines.map((line) => ({
      unit: line.unit,
      quantity: toQuantity(line.quantity ?? '', line.unit),
      costPaise: toPaise(line.cost ?? ''),
      amountPaise: toPaise(line.amount ?? ''),
      unsure: line.unsure,
    })),
  ).lines;

  const left = new Set(lines.keys());
  for (const line of right.lines) {
    // A forgotten line must not make all lines after it wrong, so each takes the line most like it.
    let best = { index: -1, count: 0 };
    for (const index of left) {
      const count = lineFields.filter((field) =>
        isRight[field](lines[index]!, line),
      ).length;
      if (count > best.count) best = { index, count };
    }
    left.delete(best.index);
    for (const field of lineFields) {
      const ok = best.count > 0 && isRight[field](lines[best.index]!, line);
      fields.push({ field, isRight: ok });
      if (!ok && best.count > 0 && !checks[best.index]!.has(field)) missed++;
    }
  }
  return { fields, missed, madeUp: left.size };
}
