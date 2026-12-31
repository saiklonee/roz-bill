'use server';

import { cookies } from 'next/headers';
import { z } from 'zod';
import { profileSchema } from '../../../lib/settings';
import { languageCookie, toLanguage } from '../../../lib/words/language';
import { isTooFast } from '../../../server/limits';
import { requireAccount } from '../../../server/person';
import { joinShop } from '../../../server/staff';

const schema = z.object({
  token: z.string().max(100),
  name: profileSchema.shape.name,
});

/** Joins the shop of this link as staff. Gives the id of the shop. */
export async function joinAction(input: unknown) {
  const person = await requireAccount();
  const joining = schema.safeParse(input);
  if (!joining.success) return 'failed';
  try {
    if (await isTooFast(`join:${person.id}`, 10)) return 'failed';
    const shopId = await joinShop(
      person.id,
      joining.data.token,
      joining.data.name,
      toLanguage((await cookies()).get(languageCookie)?.value),
    );
    return shopId ? { shopId } : 'linkOver';
  } catch (error) {
    console.error('join:', error instanceof Error && error.message);
    return 'failed';
  }
}
