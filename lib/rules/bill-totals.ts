import { lineAmount, type Unit } from './money.ts';

export interface BillLine {
  pricePaise: number;
  unit: Unit;
  quantity: number;
}

/**
 * The sums of one bill. The phone shows them and the server works them out again.
 * total = subtotal - discount + roundOff, and the total is always full rupees.
 */
export function billTotals(lines: BillLine[], discountPaise = 0) {
  const subtotalPaise = lines.reduce(
    (sum, line) => sum + lineAmount(line.pricePaise, line.unit, line.quantity),
    0,
  );
  if (discountPaise < 0 || discountPaise > subtotalPaise) {
    throw new RangeError('The discount is larger than the bill');
  }
  const exact = subtotalPaise - discountPaise;
  const totalPaise = Math.floor((exact + 50) / 100) * 100;
  return {
    subtotalPaise,
    discountPaise,
    roundOffPaise: totalPaise - exact,
    totalPaise,
  };
}
