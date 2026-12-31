import { formatMoney } from './rules/money.ts';
import type { Words } from './words/en.ts';

/** "owes ₹200", "owes nothing" or "₹50 in advance". */
export const owesText = (words: Words, paise: number) =>
  paise > 0
    ? words.owes(formatMoney(paise))
    : paise < 0
      ? words.inAdvance(formatMoney(-paise))
      : words.owesNothing;
