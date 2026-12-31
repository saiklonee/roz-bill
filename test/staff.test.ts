import pg from 'pg';
import { afterAll, beforeEach, expect, test } from 'vitest';
import { shopA, shopB } from '../db/seed.ts';
import { pageWithoutIds } from '../lib/problem-report.ts';
import { inShop, type Member } from '../server/db.ts';
import { saveProblem } from '../server/problems.ts';
import { findShop } from '../server/shops.ts';
import {
  getStaff,
  invitedShop,
  inviteStaff,
  joinShop,
  removeStaff,
  setStaffDiscount,
} from '../server/staff.ts';
import { ownerUrl } from './make-database.ts';

const database = new pg.Client(ownerUrl('rozbill_test'));
await database.connect();
afterAll(() => database.end());

const boss: Member = { userId: shopA.owner, shopId: shopA.shop, role: 'owner' };
const helper: Member = {
  userId: shopA.staff,
  shopId: shopA.shop,
  role: 'staff',
};
const newPerson = async () => {
  const { rows } = await database.query<{ id: string }>(
    `insert into users (name, email, "emailVerified")
     values ('New', gen_random_uuid() || '@example.com', true) returning id`,
  );
  return rows[0]!.id;
};
beforeEach(() => database.query('delete from invites'));

test('a link lets one person in, as staff, once', async () => {
  const token = await inviteStaff(boss);
  expect(await invitedShop(token)).toBe('Ramesh Kirana');
  const [first, second] = [await newPerson(), await newPerson()];
  expect(await joinShop(first, token, 'Ravi', 'en')).toBe(shopA.shop);
  expect(await joinShop(second, token, 'Late', 'en')).toBeNull();
  expect(await invitedShop(token)).toBeUndefined();
  expect((await findShop(first, shopA.shop))?.role).toBe('staff');
  expect((await getStaff(boss)).people.map(({ name }) => name)).toContain(
    'Ravi',
  );

  await removeStaff(boss, first);
  expect(await findShop(first, shopA.shop)).toBeUndefined();
  // The same person can come back with a new link.
  const again = await inviteStaff(boss);
  expect(await joinShop(first, again, 'Ravi', 'en')).toBe(shopA.shop);
  await removeStaff(boss, first);
});

test('a link is over after 48 hours, and when there is a newer one', async () => {
  const old = await inviteStaff(boss);
  const token = await inviteStaff(boss);
  const person = await newPerson();
  expect(await joinShop(person, old, 'Ravi', 'en')).toBeNull();
  const { rows } = await database.query<{ hours: number; token_hash: string }>(
    `select round(extract(epoch from expires_at - now()) / 3600)::int as hours, token_hash
     from invites`,
  );
  expect(rows).toHaveLength(1);
  expect(rows[0]!.hours).toBe(48);
  expect(rows[0]!.token_hash).not.toContain(token);
  await database.query(`update invites set expires_at = now()`);
  expect(await invitedShop(token)).toBeUndefined();
  expect(await joinShop(person, token, 'Ravi', 'en')).toBeNull();
});

test('the owner does not use up the link and stays the owner', async () => {
  const token = await inviteStaff(boss);
  expect(await joinShop(boss.userId, token, 'x', 'en')).toBe(shopA.shop);
  expect((await findShop(boss.userId, shopA.shop))?.role).toBe('owner');
  expect(await invitedShop(token)).toBe('Ramesh Kirana');
});

test('nobody removes an owner, or the staff of another shop', async () => {
  await removeStaff(boss, boss.userId);
  await removeStaff(boss, shopB.staff);
  expect(await findShop(boss.userId, shopA.shop)).toBeDefined();
  expect(await findShop(shopB.staff, shopB.shop)).toBeDefined();
});

test('staff can not do what the owner does here, and the database refuses it too', async () => {
  expect(() => getStaff(helper)).toThrow('Only for the owner');
  await expect(inviteStaff(helper)).rejects.toThrow('Only for the owner');
  await expect(removeStaff(helper, boss.userId)).rejects.toThrow();
  await expect(setStaffDiscount(helper, 100)).rejects.toThrow();
  for (const sql of [
    'update shops set staff_discount_limit_percent = 100',
    `update shop_members set removed_at = now() where role = 'owner'`,
    `insert into invites (shop_id, token_hash, expires_at)
     values ('${shopA.shop}', 'x', now() + interval '1 day')`,
  ]) {
    await expect(
      inShop(helper, (client) => client.query(sql)),
      sql,
    ).rejects.toThrow('row-level security');
  }
});

test('a message has no ids, and a shop can not send without end', async () => {
  expect(
    pageWithoutIds(`/shop/${shopA.shop}/udhaar/${crypto.randomUUID()}?a=b`),
  ).toBe('/shop/id/udhaar/id');
  const report = { page: '/shop/id/bill', version: 'x', message: 'Broken' };
  await database.query('delete from problems where shop_id = $1', [shopA.shop]);
  for (let i = 0; i < 20; i++) await saveProblem(helper, report);
  await expect(saveProblem(helper, report)).rejects.toThrow('Too many');
});
