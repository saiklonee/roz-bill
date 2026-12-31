import { apiMember } from '../../../../../../server/person';
import { findPicture } from '../../../../../../server/pictures';

export async function GET(
  _: Request,
  { params }: RouteContext<'/api/shop/[shopId]/pictures/[pictureId]'>,
) {
  const { shopId, pictureId } = await params;
  const member = await apiMember(shopId);
  if (member instanceof Response) return member;
  const picture = await findPicture(member, pictureId);
  if (!picture) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(picture.bytes), {
    headers: {
      'Content-Type': picture.type,
      'X-Content-Type-Options': 'nosniff',
      // A new picture has a new id, so this one never changes. "private": only this browser.
      'Cache-Control': 'private, max-age=31536000, immutable',
    },
  });
}
