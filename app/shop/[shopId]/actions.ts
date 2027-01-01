'use server';

import pg from 'pg';
import { z } from 'zod';
import { itemSchema, stockCountSchema } from '../../../lib/item';
import { confirmedBillSchema, sampleReading } from '../../../lib/supplier-bill';
import type { ReadOutcome } from '../../../lib/photo';
import type { DayView } from '../../../lib/day';
import { shopDay } from '../../../lib/rules/shop-day';
import { profileSchema, shopSettingsSchema } from '../../../lib/settings';
import { findBill } from '../../../server/bills';
import { closeDay } from '../../../server/days';
import {
  archiveItem,
  correctStock,
  saveItem,
  saveItems,
} from '../../../server/items';
import { requireMember, requireOwner } from '../../../server/person';
import {
  getShopSettings,
  saveProfile,
  saveShopSettings,
} from '../../../server/settings';
import { problemSchema } from '../../../lib/problem-report';
import { saveProblem } from '../../../server/problems';
import {
  confirmSupplierBill,
  readSupplierBill,
} from '../../../server/supplier-bills';
import { deleteShop } from '../../../server/shops';
import {
  inviteStaff,
  removeStaff,
  setStaffDiscount,
} from '../../../server/staff';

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

/** Only for the demo shop: a saved answer in the place of a photo, so visitors cost nothing. */
export async function readSampleAction(
  shopId: string,
  input: unknown,
): Promise<ReadOutcome> {
  const owner = await requireOwner(shopId);
  const sample = z
    .object({ id: z.uuid(), language: z.enum(['en', 'hi']) })
    .safeParse(input);
  if (!sample.success) return 'notRead';
  return readSupplierBill(owner, sample.data.id, true, async () =>
    sampleReading(sample.data.language),
  ).catch(() => 'notRead' as const);
}

export async function confirmBillAction(
  shopId: string,
  input: unknown,
): Promise<Outcome | 'seenBefore'> {
  const owner = await requireOwner(shopId);
  const bill = confirmedBillSchema.safeParse(input);
  if (!bill.success) return 'notSaved';
  let outcome: 'saved' | 'seenBefore' = 'saved';
  const saved = await attempt('confirm supplier bill', async () => {
    outcome = await confirmSupplierBill(owner, bill.data);
  });
  return saved === 'saved' ? outcome : saved;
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

const countSchema = z.object({
  shopDay: z.iso.date(),
  countedPaise: z.int().min(0).max(2_000_000_000),
});

/** Counts the drawer. Gives the day back, now with what should have been there. */
export async function closeDayAction(
  shopId: string,
  input: unknown,
): Promise<DayView | 'notSaved'> {
  const owner = await requireOwner(shopId);
  const count = countSchema.safeParse(input);
  if (!count.success || count.data.shopDay > shopDay(new Date())) {
    return 'notSaved';
  }
  let day: DayView | undefined;
  const outcome = await attempt('close day', async () => {
    day = await closeDay(owner, count.data);
  });
  return outcome === 'saved' ? day! : 'notSaved';
}

/** One bill, for the udhaar page of a customer. */
export async function getBillAction(shopId: string, billId: unknown) {
  const member = await requireMember(shopId);
  const id = z.uuid().safeParse(billId);
  return id.success ? findBill(member, id.data) : undefined;
}

/**
 * Deletes the shop for ever. The name is typed once more, so that nobody does it by accident.
 * Gives the id of the person, because the phone keeps its bills under it.
 */
export async function deleteShopAction(shopId: string, name: unknown) {
  const owner = await requireOwner(shopId);
  if (name !== (await getShopSettings(owner)).name) return undefined;
  const outcome = await attempt('delete shop', () => deleteShop(owner));
  return outcome === 'saved' ? owner.userId : undefined;
}

/** Gives the secret part of the link, or nothing when it did not work. */
export async function inviteStaffAction(shopId: string) {
  const owner = await requireOwner(shopId);
  let token: string | undefined;
  await attempt('invite staff', async () => {
    token = await inviteStaff(owner);
  });
  return token;
}

export async function removeStaffAction(
  shopId: string,
  input: unknown,
): Promise<Outcome> {
  const owner = await requireOwner(shopId);
  const userId = z.uuid().safeParse(input);
  if (!userId.success) return 'notSaved';
  return attempt('remove staff', () => removeStaff(owner, userId.data));
}

export async function setStaffDiscountAction(
  shopId: string,
  input: unknown,
): Promise<Outcome> {
  const owner = await requireOwner(shopId);
  const percent = z.int().min(0).max(100).safeParse(input);
  if (!percent.success) return 'notSaved';
  return attempt('staff discount', () => setStaffDiscount(owner, percent.data));
}

/** Everyone in the shop can say that something is wrong. */
export async function reportProblemAction(
  shopId: string,
  input: unknown,
): Promise<Outcome> {
  const member = await requireMember(shopId);
  const report = problemSchema.safeParse(input);
  if (!report.success) return 'notSaved';
  return attempt('problem', () => saveProblem(member, report.data));
}
