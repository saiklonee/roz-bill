import { lineAmount, type Unit } from './money.ts';

export const lineFields = ['name', 'quantity', 'cost', 'amount'] as const;
export type LineField = (typeof lineFields)[number];

/** One line of a supplier bill. A number that could not be read is missing. */
export interface ReadLine {
  unit: Unit;
  quantity?: number;
  /** For one piece, one kg or one litre. */
  costPaise?: number;
  amountPaise?: number;
  /** What the model itself was not sure about. */
  unsure: readonly LineField[];
}

/** Suppliers round to a full rupee, so less than one rupee apart is the same. */
export const isSame = (a: number, b: number) => Math.abs(a - b) < 100;

/**
 * Which fields a person must look at. The model can be sure and still be wrong, so its own
 * feeling is only one of three reasons. The other two are sums, and a wrong number breaks them.
 */
export function fieldsToCheck(lines: ReadLine[], totalPaise?: number) {
  const inLines = lines.map((line) => {
    const check = new Set<LineField>(line.unsure);
    const { quantity, costPaise, amountPaise } = line;
    if (!quantity) check.add('quantity');
    if (costPaise === undefined) check.add('cost');
    if (amountPaise === undefined) check.add('amount');
    if (
      quantity &&
      costPaise !== undefined &&
      amountPaise !== undefined &&
      !isSame(lineAmount(costPaise, line.unit, quantity), amountPaise)
    ) {
      // One of the three is wrong, and the sum does not say which.
      check.add('quantity').add('cost').add('amount');
    }
    return check;
  });
  // A missing amount counts as nothing, so then the total is marked as well.
  const sum = lines.reduce((all, line) => all + (line.amountPaise ?? 0), 0);
  return {
    lines: inLines,
    total: totalPaise === undefined || !isSame(sum, totalPaise),
  };
}
