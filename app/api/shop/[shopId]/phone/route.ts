import { z } from 'zod';
import { apiMember } from '../../../../../server/person';
import { copyForPhone } from '../../../../../server/phone';

/** The items, customers and settings that a phone keeps. */
export async function GET(
  request: Request,
  { params }: RouteContext<'/api/shop/[shopId]/phone'>,
) {
  const member = await apiMember((await params).shopId);
  if (member instanceof Response) return member;
  const device = z
    .uuid()
    .safeParse(new URL(request.url).searchParams.get('device'));
  if (!device.success) return new Response(null, { status: 400 });
  return Response.json(await copyForPhone(member, device.data), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
