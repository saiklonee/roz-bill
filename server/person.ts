import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { getAuth, loginIsReady } from './auth.ts';
import type { Member } from './db.ts';
import { isTooFast } from './limits.ts';
import { findShop, myShops } from './shops.ts';

/** Who is logged in, or nothing. "cache": asked once for each request. */
export const getPerson = cache(async () => {
  // Reads the request first, so that no page is ever built with one person in it.
  const requestHeaders = await headers();
  if (!loginIsReady()) return undefined;
  // A page can not send a new cookie, so only app/api makes the login longer.
  const session = await getAuth().api.getSession({
    headers: requestHeaders,
    query: { disableRefresh: true },
  });
  return session?.user;
});

export async function requirePerson() {
  return (await getPerson()) ?? redirect('/');
}

/** Someone with a Google login. A visitor of the demo has none, and can not start a real shop. */
export async function getAccount() {
  const person = await getPerson();
  return person?.isAnonymous ? undefined : person;
}

export async function requireAccount() {
  return (await getAccount()) ?? redirect('/');
}

/** Nobody taps this often in a minute. A program does. */
const mostPerMinute = 300;

/** All shops of this person. Asked once for each request, because the frame and the page need it. */
export const getShops = cache(async () => myShops((await requirePerson()).id));

/**
 * The shop in the address, for someone who belongs to it. Everyone else gets "not found", so
 * nobody learns which shops exist. Every page asks for itself: a layout does not run again
 * when someone goes to the next page.
 */
export const requireShop = cache(async (shopId: string) => {
  const shops = await getShops();
  return shops.find((shop) => shop.id === shopId) ?? notFound();
});

/** Who is asking, for the services that read or change the data of this shop. */
export async function requireMember(shopId: string): Promise<Member> {
  const { id: userId } = await requirePerson();
  // Together, because every page waits for both.
  const [{ role }, tooFast] = await Promise.all([
    requireShop(shopId),
    isTooFast(userId, mostPerMinute),
  ]);
  if (tooFast) throw new Error('Too fast');
  return { userId, shopId, role };
}

/** For the pages and buttons that only the owner has. Staff go to the bill page. */
export async function requireOwner(shopId: string): Promise<Member> {
  const member = await requireMember(shopId);
  if (member.role !== 'owner') redirect(`/shop/${shopId}/bill`);
  return member;
}

/** For app/api: who is asking, or the answer that refuses. A program can not follow a redirect to a login. */
export async function apiMember(shopId: string): Promise<Member | Response> {
  // At most once a day this makes the login longer, so who uses the app stays logged in.
  const session = loginIsReady()
    ? await getAuth().api.getSession({ headers: await headers() })
    : null;
  if (!session) return new Response(null, { status: 401 });
  const person = session.user;
  const shop = await findShop(person.id, shopId);
  if (!shop) return new Response(null, { status: 404 });
  if (await isTooFast(person.id, mostPerMinute)) {
    return new Response(null, { status: 429 });
  }
  return { userId: person.id, shopId, role: shop.role };
}
