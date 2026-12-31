import { createHash, randomBytes } from 'node:crypto';
import { asPerson, getPool, inShop, type Member } from './db.ts';

export interface StaffView {
  people: { userId: string; name: string; photoId: string | null }[];
  discountPercent: number;
  /** A link that nobody has used yet works until then. */
  inviteUntil: string | null;
}

const onlyOwner = (member: Member) => {
  if (member.role !== 'owner') throw new Error('Only for the owner');
};

/** Only this is saved. Who reads the database can not make a link from it. */
const hashOf = (token: string) =>
  createHash('sha256').update(token).digest('hex');

export function getStaff(owner: Member) {
  onlyOwner(owner);
  return inShop(owner, async (client): Promise<StaffView> => {
    const { rows: people } = await client.query<StaffView['people'][number]>(
      `select user_id as "userId", name, photo_id as "photoId" from shop_members
       where role = 'staff' and removed_at is null order by name, user_id`,
    );
    const { rows } = await client.query<Omit<StaffView, 'people'>>(
      `select staff_discount_limit_percent as "discountPercent",
         (select to_char(max(expires_at) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
           from invites where used_at is null and expires_at > now()) as "inviteUntil"
       from shops`,
    );
    return { people, ...rows[0]! };
  });
}

/** Gives the secret part of the link. It is shown once and never saved. */
export async function inviteStaff(owner: Member) {
  onlyOwner(owner);
  const token = randomBytes(32).toString('base64url');
  await inShop(owner, async (client) => {
    await client.query('delete from invites where used_at is null');
    await client.query(
      `insert into invites (shop_id, token_hash, expires_at)
       values ($1, $2, now() + interval '48 hours')`,
      [owner.shopId, hashOf(token)],
    );
  });
  return token;
}

/** The person stays in the list of the shop, because old bills say who made them. */
export async function removeStaff(owner: Member, userId: string) {
  onlyOwner(owner);
  await inShop(owner, (client) =>
    client.query(
      `update shop_members set removed_at = now()
       where user_id = $1 and role = 'staff' and removed_at is null`,
      [userId],
    ),
  );
}

export async function setStaffDiscount(owner: Member, percent: number) {
  onlyOwner(owner);
  await inShop(owner, (client) =>
    client.query('update shops set staff_discount_limit_percent = $1', [
      percent,
    ]),
  );
}

/** The name of the shop behind a link, or nothing when the link does not work any more. */
export async function invitedShop(token: string) {
  const { rows } = await getPool().query<{ name: string | null }>(
    'select invited_shop($1) as name',
    [hashOf(token)],
  );
  return rows[0]?.name ?? undefined;
}

/** Gives the shop, or null when the link does not work any more. */
export const joinShop = (
  userId: string,
  token: string,
  name: string,
  language: string,
) =>
  asPerson(userId, async (client) => {
    const { rows } = await client.query<{ shop: string | null }>(
      'select join_shop($1, $2, $3) as shop',
      [hashOf(token), name, language],
    );
    return rows[0]!.shop;
  });
