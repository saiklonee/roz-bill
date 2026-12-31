'use server';

import pg from 'pg';
import { z } from 'zod';
import { itemSchema, stockCountSchema } from '../../../lib/item';
import { profileSchema, shopSettingsSchema } from '../../../lib/settings';
import {
  archiveItem,
  correctStock,
  saveItem,
  saveItems,
} from '../../../server/items';
import { requireMember, requireOwner } from '../../../server/person';
import { saveProfile, saveShopSettings } from '../../../server/settings';

// Anyone can call these with anything, so each one checks the person and every field again.

export type Outcome = 'saved' | 'barcodeTaken' | 'notSaved';

async function attempt(name: string, work: () => Promise<unknown>) {
  try {
    await work();
    return 'saved';
  } catch (error) {
    if (
      error instanceof pg.DatabaseError &&
      error.constraint === 'items_shop_id_barcode_key'
    ) {
      return 'barcodeTaken';
    }
    // Only the message: the rest of the error can have personal data in it.
    console.error(`${name}:`, error instanceof Error && error.message);
    return 'notSaved';
  }
}

export async function saveItemAction(
  shopId: string,
  input: unknown,
): Promise<Outcome> {
  const owner = await requireOwner(shopId);
  const item = itemSchema.safeParse(input);
  if (!item.success) return 'notSaved';
  return attempt('save item', () => saveItem(owner, item.data));
}

export async function saveItemsAction(
  shopId: string,
  input: unknown,
): Promise<Outcome> {
  const owner = await requireOwner(shopId);
  const items = z.array(itemSchema).min(1).max(100).safeParse(input);
  if (!items.success) return 'notSaved';
  return attempt('save items', () => saveItems(owner, items.data));
}

export async function correctStockAction(
  shopId: string,
  input: unknown,
): Promise<Outcome> {
  const owner = await requireOwner(shopId);
  const count = stockCountSchema.safeParse(input);
  if (!count.success) return 'notSaved';
  return attempt('correct stock', () => correctStock(owner, count.data));
}

export async function archiveItemAction(
  shopId: string,
  input: unknown,
): Promise<Outcome> {
  const owner = await requireOwner(shopId);
  const itemId = z.uuid().safeParse(input);
  if (!itemId.success) return 'notSaved';
  return attempt('archive item', () => archiveItem(owner, itemId.data));
}

export async function saveShopAction(
  shopId: string,
  input: unknown,
): Promise<Outcome> {
  const owner = await requireOwner(shopId);
  const shop = shopSettingsSchema.safeParse(input);
  if (!shop.success) return 'notSaved';
  return attempt('save shop', () => saveShopSettings(owner, shop.data));
}

/** Everyone can change their own name, photo and language. */
export async function saveProfileAction(
  shopId: string,
  input: unknown,
): Promise<Outcome> {
  const member = await requireMember(shopId);
  const profile = profileSchema.safeParse(input);
  if (!profile.success) return 'notSaved';
  return attempt('save profile', () => saveProfile(member, profile.data));
}
