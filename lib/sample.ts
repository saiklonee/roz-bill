import type { OwnerItem } from './item.ts';
import type { ItemPicture } from './item-art.ts';
import type { Customer, PhoneItem } from './phone/copy.ts';

// Sample data in the shape of the real data, for the demo shop, the practice bill and Today.
// Stage 7 gives Today its real numbers.
// The names of items and people are data, so they are not in the word files.

const item = (
  id: ItemPicture,
  name: string,
  pricePaise: number,
  unit: PhoneItem['unit'] = 'piece',
): PhoneItem => ({
  id,
  name,
  unit,
  pricePaise,
  picture: id,
  colour: 'own',
  barcode: null,
  photoId: null,
  sold: 0,
  isOut: false,
});

export const sampleItems = [
  item('milk', 'Milk 500 ml', 3000),
  item('bread', 'Bread', 4500),
  item('biscuit', 'Glucose biscuits', 1000),
  item('egg', 'Egg', 700),
  item('sugar', 'Sugar', 4800, 'kg'),
  item('dal', 'Toor dal', 16000, 'kg'),
  item('flour', 'Wheat flour 5 kg', 26000),
  item('tea', 'Tea 250 g', 14000),
  item('oil', 'Sunflower oil 1 L', 14500),
  item('soap', 'Bath soap', 3800),
  item('chips', 'Potato chips', 2000),
  item('powder', 'Washing powder', 11000),
];

const customer = (
  name: string,
  phone: string,
  owesPaise: number,
): Customer => ({
  id: name,
  name,
  phone,
  owesPaise,
});

export const sampleCustomers = [
  customer('Suresh', '9000000011', 125000),
  customer('Lata', '9000000012', 98000),
  customer('Imran', '9000000013', 76000),
];

export type PaidWith = 'cash' | 'upi' | 'udhaar';

const bill = (
  number: string,
  time: string,
  itemCount: number,
  paidWith: PaidWith,
  totalPaise: number,
  customer?: string,
) => ({
  number,
  soldAt: `2026-12-31T${time}:00+05:30`,
  itemCount,
  paidWith,
  totalPaise,
  customer,
});

export const sampleToday = {
  shopDay: '2026-12-31',
  salesPaise: 624000,
  billCount: 48,
  profitPaise: 91000,
  paidPaise: { cash: 348000, upi: 221000, udhaar: 55000 },
  drawer: {
    openingPaise: 50000,
    udhaarPaidPaise: 40000,
    moves: [{ reason: 'Paid to milk supplier', paise: -60000 }],
    totalPaise: 378000,
  },
  best: [
    { name: 'Eggs', picture: 'egg', sold: 48 },
    { name: 'Milk 500 ml', picture: 'milk', sold: 31 },
    { name: 'Bread', picture: 'bread', sold: 14 },
    { name: 'Glucose biscuits', picture: 'biscuit', sold: 12 },
  ] satisfies { name: string; picture: ItemPicture; sold: number }[],
  low: [
    { name: 'Bath soap', picture: 'soap', left: 2 },
    { name: 'Milk 500 ml', picture: 'milk', left: 3 },
    { name: 'Glucose biscuits', picture: 'biscuit', left: 4 },
  ] satisfies { name: string; picture: ItemPicture; left: number }[],
  udhaar: {
    totalPaise: 845000,
    customerCount: 14,
    most: [
      { name: 'Suresh', paise: 125000 },
      { name: 'Lata', paise: 98000 },
      { name: 'Imran', paise: 76000 },
    ],
  },
  latest: [
    bill('A-148', '18:42', 3, 'cash', 7400),
    bill('A-147', '18:35', 6, 'upi', 41200),
    bill('B-31', '18:31', 2, 'udhaar', 19000, 'Suresh'),
    bill('A-146', '18:18', 1, 'cash', 3000),
    bill('A-145', '18:09', 4, 'upi', 28600),
    bill('B-30', '17:58', 2, 'cash', 5500),
    bill('A-144', '17:51', 7, 'upi', 53400),
    bill('A-143', '17:40', 1, 'cash', 4500),
  ],
};

export const sampleShop = {
  name: 'Ramesh Kirana',
  openedAt: '2026-12-31T07:12:00+05:30',
  itemCount: 214,
  person: 'Ramesh Patil',
  settings: {
    name: 'Ramesh Kirana',
    phone: '9000000001',
    // Not a real address, so nobody can pay to it by mistake.
    upiId: 'demo@example',
    staffDiscountPercent: 0,
  },
};

/** The same items as the owner of the demo shop sees them. */
export const sampleOwnerItems: OwnerItem[] = sampleItems.map((one, index) => ({
  ...one,
  costPaise: Math.round(one.pricePaise * 0.85),
  countsStock: true,
  lowAt: one.unit === 'piece' ? 10 : 5000,
  left: (one.unit === 'piece' ? 1 : 1000) * (4 + ((index * 7) % 40)),
  addedByStaff: false,
}));
