import type { ItemPicture } from './item-art.ts';
import type { Unit } from './rules/money.ts';

/** What most kirana shops sell. The owner adds the price. The names are data, so not in the word files. */
export const commonItems: {
  en: string;
  hi: string;
  unit: Unit;
  picture: ItemPicture;
}[] = [
  { en: 'Milk 500 ml', hi: 'दूध 500 ml', unit: 'piece', picture: 'milk' },
  { en: 'Curd 400 g', hi: 'दही 400 g', unit: 'piece', picture: 'milk' },
  { en: 'Bread', hi: 'ब्रेड', unit: 'piece', picture: 'bread' },
  { en: 'Egg', hi: 'अंडा', unit: 'piece', picture: 'egg' },
  { en: 'Sugar', hi: 'चीनी', unit: 'kg', picture: 'sugar' },
  { en: 'Jaggery', hi: 'गुड़', unit: 'kg', picture: 'sugar' },
  { en: 'Salt 1 kg', hi: 'नमक 1 kg', unit: 'piece', picture: 'powder' },
  { en: 'Rice', hi: 'चावल', unit: 'kg', picture: 'flour' },
  { en: 'Basmati rice', hi: 'बासमती चावल', unit: 'kg', picture: 'flour' },
  { en: 'Wheat flour 5 kg', hi: 'आटा 5 kg', unit: 'piece', picture: 'flour' },
  { en: 'Maida', hi: 'मैदा', unit: 'kg', picture: 'flour' },
  { en: 'Besan', hi: 'बेसन', unit: 'kg', picture: 'flour' },
  { en: 'Sooji', hi: 'सूजी', unit: 'kg', picture: 'flour' },
  { en: 'Poha', hi: 'पोहा', unit: 'kg', picture: 'flour' },
  { en: 'Toor dal', hi: 'तूर दाल', unit: 'kg', picture: 'dal' },
  { en: 'Moong dal', hi: 'मूंग दाल', unit: 'kg', picture: 'dal' },
  { en: 'Chana dal', hi: 'चना दाल', unit: 'kg', picture: 'dal' },
  { en: 'Urad dal', hi: 'उड़द दाल', unit: 'kg', picture: 'dal' },
  { en: 'Rajma', hi: 'राजमा', unit: 'kg', picture: 'dal' },
  { en: 'Kabuli chana', hi: 'काबुली चना', unit: 'kg', picture: 'dal' },
  {
    en: 'Sunflower oil 1 L',
    hi: 'सूरजमुखी तेल 1 L',
    unit: 'piece',
    picture: 'oil',
  },
  { en: 'Mustard oil 1 L', hi: 'सरसों तेल 1 L', unit: 'piece', picture: 'oil' },
  { en: 'Ghee 500 ml', hi: 'घी 500 ml', unit: 'piece', picture: 'oil' },
  { en: 'Tea 250 g', hi: 'चाय पत्ती 250 g', unit: 'piece', picture: 'tea' },
  { en: 'Coffee 50 g', hi: 'कॉफ़ी 50 g', unit: 'piece', picture: 'tea' },
  { en: 'Turmeric 100 g', hi: 'हल्दी 100 g', unit: 'piece', picture: 'powder' },
  {
    en: 'Chilli powder 100 g',
    hi: 'मिर्च पाउडर 100 g',
    unit: 'piece',
    picture: 'powder',
  },
  {
    en: 'Coriander powder 100 g',
    hi: 'धनिया पाउडर 100 g',
    unit: 'piece',
    picture: 'powder',
  },
  { en: 'Cumin 100 g', hi: 'जीरा 100 g', unit: 'piece', picture: 'powder' },
  {
    en: 'Glucose biscuits',
    hi: 'ग्लूकोज़ बिस्कुट',
    unit: 'piece',
    picture: 'biscuit',
  },
  { en: 'Potato chips', hi: 'आलू चिप्स', unit: 'piece', picture: 'chips' },
  { en: 'Noodles', hi: 'नूडल्स', unit: 'piece', picture: 'chips' },
  { en: 'Bath soap', hi: 'नहाने का साबुन', unit: 'piece', picture: 'soap' },
  { en: 'Dish wash bar', hi: 'बर्तन बार', unit: 'piece', picture: 'soap' },
  {
    en: 'Washing powder 1 kg',
    hi: 'कपड़े का पाउडर 1 kg',
    unit: 'piece',
    picture: 'powder',
  },
  { en: 'Shampoo sachet', hi: 'शैम्पू पाउच', unit: 'piece', picture: 'shampoo' },
  { en: 'Toothpaste', hi: 'टूथपेस्ट', unit: 'piece', picture: 'medicine' },
  { en: 'Onion', hi: 'प्याज़', unit: 'kg', picture: 'vegetable' },
  { en: 'Potato', hi: 'आलू', unit: 'kg', picture: 'vegetable' },
  { en: 'Matchbox', hi: 'माचिस', unit: 'piece', picture: 'box' },
];
