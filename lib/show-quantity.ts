import { formatMoney, type Unit } from './rules/money.ts';
import type { Words } from './words/en.ts';

/** "3", "250 g" or "1.5 kg". */
export function showQuantity(quantity: number, unit: Unit) {
  if (unit === 'piece') return String(quantity);
  const [large, small] = unit === 'kg' ? ['kg', 'g'] : ['L', 'ml'];
  return Math.abs(quantity) >= 1000
    ? `${quantity / 1000} ${large}`
    : `${quantity} ${small}`;
}

/** "₹30", "₹48 a kg" */
export const showPrice = (
  words: Words,
  { unit, pricePaise }: { unit: Unit; pricePaise: number },
) => words.priceOf[unit](formatMoney(pricePaise));
