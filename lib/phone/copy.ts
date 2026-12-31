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
  items: PhoneItem[];
  customers: Customer[];
}
