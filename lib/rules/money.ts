// Money is whole paise and quantity is whole pieces, grams or millilitres. Never a decimal.

export const units = ['piece', 'kg', 'litre'] as const;
export type Unit = (typeof units)[number];

/**
 * What a quantity costs, in paise. The price is for one piece, one kg or one litre.
 * Half a paisa and more goes up.
 */
export const lineAmount = (pricePaise: number, unit: Unit, quantity: number) =>
  unit === 'piece'
    ? pricePaise * quantity
    : // Adding 500 before the division rounds without ever making a decimal number.
      Math.floor((pricePaise * quantity + 500) / 1000);

const rupees = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

/** 102000 becomes "₹1,020" and 1250 becomes "₹12.50". Paise only show when there are any. */
export function formatMoney(paise: number) {
  const size = Math.abs(paise);
  const rest = size % 100;
  const text = rupees.format((size - rest) / 100);
  return `${paise < 0 ? '-' : ''}₹${text}${rest ? `.${String(rest).padStart(2, '0')}` : ''}`;
}

/** "14.50" becomes 1450. Anything that is not an amount of money gives undefined. */
export const toPaise = (typed: string) => toWhole(typed, 2);

/** "1.5" kg becomes 1500 grams, and "3" pieces stays 3. */
export const toQuantity = (typed: string, unit: Unit) =>
  toWhole(typed, unit === 'piece' ? 0 : 3);

/** Moves the point to the right in the text itself, because 1.15 * 100 is not 115. */
function toWhole(typed: string, places: number) {
  const match = /^(\d{0,7})(?:\.(\d*))?$/.exec(typed.replace(/[\s,₹]/g, ''));
  const [, whole = '', part = ''] = match ?? [];
  if (!(whole + part) || part.length > places) return undefined;
  return Number(whole + part.padEnd(places, '0'));
}

/** The other way round, for a field that is filled in already: 1450 becomes "14.5". */
export const fromPaise = (paise: number) => String(paise / 100);
export const fromQuantity = (quantity: number, unit: Unit) =>
  String(unit === 'piece' ? quantity : quantity / 1000);
