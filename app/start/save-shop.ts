'use server';

import { newShopSchema } from '../../lib/new-shop';
import { requireAccount } from '../../server/person';
import { createShop } from '../../server/shops';

/** Anyone can call this with anything, so it checks the person and every field again. */
export async function saveShop(input: unknown) {
  const person = await requireAccount();
  const shop = newShopSchema.safeParse(input);
  if (!shop.success) return false;
  try {
    await createShop(person, shop.data);
    return true;
  } catch (error) {
    // Only the message: the rest of the error can have the phone number in it.
    console.error('create_shop:', error instanceof Error && error.message);
    return false;
  }
}
