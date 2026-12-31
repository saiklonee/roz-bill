import type { SyncAnswer } from '../operations.ts';
import type { PhoneCopy } from './copy.ts';
import type { PhoneDatabase } from './database.ts';

/** The id of this phone in this shop, for this person. */
export function deviceIdOf(shopId: string, userId: string) {
  const key = `device:${shopId}:${userId}`;
  let id = localStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(key, id);
  }
  return id;
}

/** Sends what waits, oldest first, and then fetches what is new. Throws when there is no internet. */
export async function sync(
  database: PhoneDatabase,
  shopId: string,
  userId: string,
) {
  const deviceId = deviceIdOf(shopId, userId);
  // The server only knows this phone after its first copy.
  if (!(await database.about.get(1))) {
    await fetchCopy(database, shopId, deviceId);
  }
  for (;;) {
    const next = await database.waiting
      .filter((operation) => !operation.refused)
      .limit(20)
      .toArray();
    if (next.length === 0) break;
    const response = await fetch('/api/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        shopId,
        deviceId,
        operations: next.map(({ id, kind, content }) => ({
          id,
          kind,
          content,
        })),
      }),
    });
    if (!response.ok) throw new Error(`sync: ${response.status}`);
    const answers = (await response.json()) as SyncAnswer[];
    const { waiting, about } = database;
    await database.transaction('rw', waiting, about, async () => {
      for (const { id, refused } of answers) {
        const operation = next.find((one) => one.id === id);
        if (!operation) continue;
        // Only a yes from the server takes it off the phone.
        if (refused)
          await database.waiting.update(operation.order, { refused });
        else await database.waiting.delete(operation.order);
      }
      // Kept here and not in memory: a page that loads right now needs it too.
      await about.update(1, { sentAt: Date.now() });
    });
  }
  await fetchCopy(database, shopId, deviceId);
}

async function fetchCopy(
  database: PhoneDatabase,
  shopId: string,
  deviceId: string,
) {
  const response = await fetch(`/api/shop/${shopId}/phone?device=${deviceId}`);
  if (!response.ok) throw new Error(`copy: ${response.status}`);
  await database.takeCopy((await response.json()) as PhoneCopy);
}
