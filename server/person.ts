import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { getAuth, loginIsReady } from './auth.ts';
import type { Member } from './db.ts';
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

/** Who is asking, for the services that read or change the data of this shop. */
export async function requireMember(shopId: string): Promise<Member> {
  const { role } = await requireShop(shopId);
  return { userId: (await requirePerson()).id, shopId, role };
}

/** For the pages and buttons that only the owner has. Staff go to the bill page. */
export async function requireOwner(shopId: string): Promise<Member> {
  const member = await requireMember(shopId);
  if (member.role !== 'owner') redirect(`/shop/${shopId}/bill`);
  return member;
}

/** For app/api: who is asking, or the answer that refuses. A program can not follow a redirect to a login. */
export async function apiMember(shopId: string): Promise<Member | Response> {
  const person = await getPerson();
  if (!person) return new Response(null, { status: 401 });
  const shop = await findShop(person.id, shopId);
  if (!shop) return new Response(null, { status: 404 });
  return { userId: person.id, shopId, role: shop.role };
}
