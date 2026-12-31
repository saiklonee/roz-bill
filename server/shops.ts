import type { NewShop } from '../lib/new-shop.ts';
import type { Language } from '../lib/words/language.ts';
import { asPerson, type Member } from './db.ts';

export interface MyShop {
  id: string;
  name: string;
  kind: NewShop['kind'];
  role: Member['role'];
  personName: string;
  language: Language;
  photoId: string | null;
  personPhotoId: string | null;
  isDemo: boolean;
}

/** The shops of one person, the oldest first. */
export const myShops = (userId: string) =>
  asPerson(userId, async (client) => {
    const { rows } = await client.query<MyShop>(
      `select shop_id as id, shop_name as name, kind, role, name as "personName", language,
         shop_photo_id as "photoId", person_photo_id as "personPhotoId", is_demo as "isDemo"
       from my_shops()`,
    );
    return rows;
  });

/**
 * This shop, with the role of this person in it, or nothing. The id comes from the address,
 * so it can be anything. The role comes from the database.
 */
export const findShop = async (userId: string, shopId: string) =>
  (await myShops(userId)).find((shop) => shop.id === shopId);

export const createShop = (
  person: { id: string; name: string },
  shop: NewShop,
) =>
  asPerson(person.id, (client) =>
    client.query('select create_shop($1, $2, $3, $4, $5, $6, $7, $8)', [
      shop.id,
      shop.name,
      shop.kind,
      shop.phone,
      shop.upiId || null,
      person.name,
      shop.language,
      shop.deviceId,
    ]),
  );

/** Deletes everything of this shop at once. The function checks that this is the owner. */
export const deleteShop = (member: Member) =>
  asPerson(member.userId, (client) =>
    client.query('select delete_shop($1)', [member.shopId]),
  );
