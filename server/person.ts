import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { getAuth, loginIsReady } from './auth.ts';
import { findShop } from './shops.ts';

/** Who is logged in, or nothing. "cache": asked once for each request. */
export const getPerson = cache(async () => {
  // Reads the request first, so that no page is ever built with one person in it.
  const requestHeaders = await headers();
  if (!loginIsReady()) return undefined;
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  return session?.user;
});

export async function requirePerson() {
  return (await getPerson()) ?? redirect('/login');
}

/**
 * The shop in the address, for someone who belongs to it. Everyone else gets "not found", so
 * nobody learns which shops exist. Every page asks for itself: a layout does not run again
 * when someone goes to the next page.
 */
export const requireShop = cache(async (shopId: string) => {
  const person = await requirePerson();
  return (await findShop(person.id, shopId)) ?? notFound();
});
