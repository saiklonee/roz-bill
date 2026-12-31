import type { UdhaarChange } from '../server/udhaar';
import type { OwnerItem } from './item.ts';
import type { DayView, LatestBill, NowView, Paid } from './day.ts';
import type { ItemPicture } from './item-art.ts';
import type { Customer, PhoneItem } from './phone/copy.ts';

// Sample data in the shape of the real data, only for the demo shop and the practice bill.
// Stage 9 makes a real demo shop, and then this can go.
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

/** Each sample customer has one bill on udhaar. */
export const sampleChanges = (customerId: string): UdhaarChange[] =>
  sampleCustomers
    .filter((one) => one.id === customerId)
    .map(({ id, owesPaise }, index) => ({
      id,
      kind: 'given',
      amountPaise: owesPaise,
      at: '2026-12-30T18:40:00+05:30',
      billId: null,
      billNumber: `A-${118 + index}`,
      paymentId: null,
      method: null,
    }));

const bill = (
  number: string,
  time: string,
  itemCount: number,
  paidWith: keyof Paid,
  totalPaise: number,
  customer: string | null = null,
): LatestBill => ({
  id: number,
  number,
  soldAt: `2026-12-31T${time}:00+05:30`,
  itemCount,
  paidPaise: { cash: 0, upi: 0, udhaar: 0, [paidWith]: totalPaise },
  totalPaise,
  customer,
});

const picture = (id: string) => sampleItems.find((one) => one.id === id)!;

export const sampleToday: DayView = {
  shopDay: '2026-12-31',
  openedAt: '2026-12-31T07:12:00+05:30',
  salesPaise: 624000,
  billCount: 48,
  profitPaise: 91000,
  withoutCost: 0,
  paidPaise: { cash: 348000, upi: 221000, udhaar: 55000 },
  drawer: {
    openingPaise: 50000,
    billsPaise: 348000,
    udhaarPaise: 40000,
    inPaise: 0,
    outPaise: 60000,
    refundsPaise: 0,
    moves: [
      {
        id: 'supplier',
        direction: 'out',
        reason: 'supplier',
        note: 'Milk',
        amountPaise: 60000,
      },
    ],
    expectedPaise: 378000,
  },
  best: [
    { ...picture('egg'), quantity: 48 },
    { ...picture('milk'), quantity: 31 },
    { ...picture('bread'), quantity: 14 },
    { ...picture('biscuit'), quantity: 12 },
  ],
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
  count: null,
};

export const sampleNow: NowView = {
  low: [
    { ...picture('soap'), left: 2 },
    { ...picture('milk'), left: 3 },
    { ...picture('biscuit'), left: 4 },
  ],
  udhaar: {
    totalPaise: 845000,
    customerCount: 14,
    most: sampleCustomers.map(({ id, name, owesPaise }) => ({
      id,
      name,
      paise: owesPaise,
    })),
  },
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
