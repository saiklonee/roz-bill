import type { Item } from '../item.ts';

export interface PhoneItem extends Item {
  /** On how many bills in the last 30 days. */
  sold: number;
  isOut: boolean;
}

export interface Customer {
  id: string;
  name: string;
  phone: string | null;
  owesPaise: number;
}

export interface OpenedDay {
  /** A date, such as 2026-12-31. */
  shopDay: string;
  openedAt: string;
  /** The cash was counted. */
  isClosed: boolean;
}

/** What the server gives a phone, so that it can make bills without internet. */
export interface PhoneCopy {
  /** The letter of this phone, for the numbers of its bills: A-102. */
  letter: string;
  lastNumber: number;
  shop: {
    name: string;
    phone: string;
    upiId: string | null;
    staffDiscountPercent: number;
  };
  /** The last day that was opened, or nothing before the first one. */
  day: OpenedDay | null;
  items: PhoneItem[];
  customers: Customer[];
}
