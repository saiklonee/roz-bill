import { z } from 'zod';
import { apiMember } from '../../../../../server/person';
import { pictureType } from '../../../../../server/pictures';
import { canReadBills, readBill } from '../../../../../server/read-bill';
import { readSupplierBill } from '../../../../../server/supplier-bills';

/** Seconds. Reading a long bill takes time. */
export const maxDuration = 60;
const maxPhotoBytes = 2_000_000;

/** Reads a photo of a supplier bill. The photo is only in the memory of this request. */
export async function POST(
  request: Request,
  { params }: RouteContext<'/api/shop/[shopId]/supplier-bills'>,
) {
  const member = await apiMember((await params).shopId);
  if (member instanceof Response) return member;
  if (member.role !== 'owner') return new Response(null, { status: 403 });
  if (!canReadBills()) return new Response(null, { status: 503 });
  const id = z.uuid().safeParse(new URL(request.url).searchParams.get('id'));
  if (!id.success) return new Response(null, { status: 400 });
  if (Number(request.headers.get('content-length')) > maxPhotoBytes) {
    return new Response(null, { status: 413 });
  }
  const photo = Buffer.from(await request.arrayBuffer());
  const type = pictureType(photo);
  if (!type || photo.length > maxPhotoBytes) {
    return new Response(null, { status: 415 });
  }
  try {
    const outcome = await readSupplierBill(member, id.data, false, () =>
      readBill(photo, type),
    );
    return Response.json({ outcome });
  } catch (error) {
    // Only the message: never the photo or what is on it.
    console.error('read bill:', error instanceof Error && error.message);
    return new Response(null, { status: 502 });
  }
}
