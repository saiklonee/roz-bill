import type { Profile, ShopSettings } from '../lib/settings.ts';
import { inShop, type Member } from './db.ts';
import { deletePicture } from './pictures.ts';

export const getShopSettings = (member: Member) =>
  inShop(member, async (client) => {
    const { rows } = await client.query<ShopSettings>(
      `select name, phone, coalesce(upi_id, '') as "upiId", photo_id as "photoId" from shops`,
    );
    return rows[0]!;
  });

export const saveShopSettings = (member: Member, shop: ShopSettings) =>
  inShop(member, async (client) => {
    const { rows } = await client.query<{ photo_id: string | null }>(
      'select photo_id from shops',
    );
    await client.query(
      'update shops set name = $1, phone = $2, upi_id = $3, photo_id = $4',
      [shop.name, shop.phone, shop.upiId || null, shop.photoId],
    );
    const old = rows[0]?.photo_id;
    if (old && old !== shop.photoId) await deletePicture(client, old);
  });

/** Only ever the row of the person who is asking. */
export const saveProfile = (member: Member, profile: Profile) =>
  inShop(member, async (client) => {
    const { rows } = await client.query<{ photo_id: string | null }>(
      'select photo_id from shop_members where user_id = $1',
      [member.userId],
    );
    await client.query(
      'update shop_members set name = $2, language = $3, photo_id = $4 where user_id = $1',
      [member.userId, profile.name, profile.language, profile.photoId],
    );
    const old = rows[0]?.photo_id;
    if (old && old !== profile.photoId) await deletePicture(client, old);
  });
