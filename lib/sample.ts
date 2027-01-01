import type { ItemPicture } from './item-art.ts';
import type { Customer, PhoneItem } from './phone/copy.ts';

// Sample data in the shape of the real data, only for the practice bill.
// The demo shop is a real shop: see server/demo-days.ts.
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
  category: null,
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

export const sampleSettings = {
  name: 'Ramesh Kirana',
  phone: '9000000001',
  // Not a real address, so nobody can pay to it by mistake.
  upiId: 'demo@example',
  staffDiscountPercent: 0,
};
