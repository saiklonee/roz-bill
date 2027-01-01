import { z } from 'zod';
import {
  itemColourNames,
  itemPictures,
  type ItemColour,
  type ItemPicture,
} from './item-art.ts';
import { units, type Unit } from './rules/money.ts';

/** What the bill page needs to know. There is no cost in it, so it can be on every phone. */
export interface Item {
  id: string;
  name: string;
  barcode: string | null;
  unit: Unit;
  /** For one piece, one kg or one litre. */
  pricePaise: number;
  picture: ItemPicture;
  colour: ItemColour;
  photoId: string | null;
  /** The owner's own word, such as "Snacks". */
  category: string | null;
}

/** An item as the owner sees it. */
export interface OwnerItem extends Item {
  costPaise: number | null;
  countsStock: boolean;
  /** "Tell me when fewer than". */
  lowAt: number | null;
  left: number;
  addedByStaff: boolean;
}

export const isLow = (
  item: Pick<OwnerItem, 'countsStock' | 'lowAt' | 'left'>,
) =>
  item.countsStock &&
  (item.left <= 0 || (item.lowAt !== null && item.left < item.lowAt));

export const itemPaise = z.int().min(0).max(10_000_000);
export const itemQuantity = z.int().min(0).max(100_000_000);

export const itemName = z.string().trim().min(1).max(80);
export const itemCategory = z.string().trim().min(1).max(30);
export const barcode = z.string().regex(/^[0-9A-Za-z .+/$%-]{1,60}$/);

/** What the form sends. The browser and the server both check with this. */
export const itemSchema = z.object({
  id: z.uuid(),
  name: itemName,
  barcode: barcode.nullable(),
  unit: z.enum(units),
  pricePaise: itemPaise,
  costPaise: itemPaise.nullable(),
  picture: z.enum(itemPictures),
  colour: z.enum(itemColourNames),
  photoId: z.uuid().nullable(),
  category: itemCategory.nullable(),
  countsStock: z.boolean(),
  lowAt: itemQuantity.nullable(),
  /** Only for a new item. After that, stock changes by adding to a list. */
  startStock: itemQuantity,
});
export type ItemForm = z.infer<typeof itemSchema>;

export const stockCountSchema = z.object({
  /** Made on the phone, so pressing the button twice corrects once. */
  id: z.uuid(),
  itemId: z.uuid(),
  counted: itemQuantity,
  note: z.string().trim().max(120),
});
export type StockCount = z.infer<typeof stockCountSchema>;
