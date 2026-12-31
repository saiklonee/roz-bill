'use server';

import { headers } from 'next/headers';
import { z } from 'zod';
import { getAuth } from '../../server/auth';
import { makeDemoShop } from '../../server/demo';
import { isTooFast } from '../../server/limits';
import { getPerson } from '../../server/person';
import { visitorPrint } from '../../server/visitor';

const schema = z.object({
  shopId: z.uuid(),
  deviceId: z.uuid(),
  language: z.enum(['en', 'hi']),
});

/** The demo shop of this visitor. The ids come from the phone, as for a real shop. */
export async function startDemo(input: unknown) {
  const demo = schema.safeParse(input);
  if (!demo.success) return 'failed';
  try {
    const requestHeaders = await headers();
    const visitor = visitorPrint(requestHeaders);
    if (visitor && (await isTooFast(`demo:${visitor}`, 20))) return 'full';
    // Someone who is logged in keeps that login, and gets the demo shop next to their own.
    const person =
      (await getPerson()) ??
      (await getAuth().api.signInAnonymous({ headers: requestHeaders }))!.user;
    const shopId = await makeDemoShop(person.id, demo.data, visitor);
    return shopId ? { shopId, userId: person.id } : 'full';
  } catch (error) {
    console.error('demo:', error instanceof Error && error.message);
    return 'failed';
  }
}
