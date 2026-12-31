import type { PoolClient } from 'pg';
import { inShop, type Member } from './db.ts';
import { hasRoom } from './limits.ts';

export const maxPictureBytes = 150_000;

/** Looks at the first bytes. What the sender says about the file proves nothing. */
export function pictureType(bytes: Buffer) {
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) {
    return 'image/jpeg';
  }
  if (bytes.subarray(0, 8).equals(Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'))) {
    return 'image/png';
  }
  if (
    bytes.toString('latin1', 0, 4) === 'RIFF' &&
    bytes.toString('latin1', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }
  return undefined;
}

export const savePicture = (
  member: Member,
  id: string,
  bytes: Buffer,
  type: string,
) =>
  inShop(member, async (client) => {
    if (!(await hasRoom(client, 'pictures'))) return false;
    await client.query(
      `insert into pictures (id, shop_id, bytes, type) values ($1, $2, $3, $4)
       on conflict (id) do nothing`,
      [id, member.shopId, bytes, type],
    );
    return true;
  });

export const findPicture = (member: Member, id: string) =>
  inShop(member, async (client) => {
    const { rows } = await client.query<{ bytes: Buffer; type: string }>(
      'select bytes, type from pictures where id::text = $1',
      [id],
    );
    return rows[0];
  });

export const deletePicture = (client: PoolClient, id: string) =>
  client.query('delete from pictures where id = $1', [id]);
