import type { ItemColour, ItemPicture } from './item-art.ts';
import type { CashReason } from './operations.ts';
import type { DayCash } from './rules/expected-cash.ts';
import type { Unit } from './rules/money.ts';

/** All numbers of one shop day. Only the owner gets them. */
export interface DayView {
  /** A date, such as 2026-12-31. */
  shopDay: string;
  openedAt: string | null;
  salesPaise: number;
  billCount: number;
  /** Nothing when no item that was sold has a cost. */
  profitPaise: number | null;
  /** How many items were left out of the profit, because they have no cost. */
  withoutCost: number;
  paidPaise: Paid;
  drawer: DayCash & { moves: CashMove[]; expectedPaise: number };
  best: SoldItem[];
  latest: LatestBill[];
  count: CashCount | null;
}

export type Paid = Record<'cash' | 'upi' | 'udhaar', number>;

export interface CashMove {
  id: string;
  direction: 'in' | 'out';
  reason: CashReason;
  note: string | null;
  amountPaise: number;
}

interface Pictured {
  id: string;
  name: string;
  picture: ItemPicture;
  colour: ItemColour;
  photoId: string | null;
  unit: Unit;
}
export type SoldItem = Pictured & { quantity: number };
export type LowItem = Pictured & { left: number };

export interface LatestBill {
  id: string;
  number: string;
  soldAt: string;
  itemCount: number;
  paidPaise: Paid;
  customer: string | null;
  totalPaise: number;
}

/** The newest count of the drawer for a day. */
export interface CashCount {
  countedPaise: number;
  /** What should have been there, also with bills that reached the server after the count. */
  expectedPaise: number;
  /** How many bills came after the count. */
  lateBills: number;
}

/** What is true now and not only on one day. */
export interface NowView {
  low: LowItem[];
  udhaar: {
    totalPaise: number;
    customerCount: number;
    most: { id: string; name: string; paise: number }[];
  };
}

/** Another phone of the shop that was not seen for a while. */
export interface QuietPhone {
  letter: string;
  person: string;
  seenAt: string;
}

export interface DayLine {
  shopDay: string;
  salesPaise: number;
  billCount: number;
  count: CashCount | null;
}
