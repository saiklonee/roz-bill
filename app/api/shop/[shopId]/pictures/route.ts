import { apiMember } from '../../../../../server/person';
import {
  maxPictureBytes,
  pictureType,
  savePicture,
} from '../../../../../server/pictures';

/** Saves a small picture and answers with its id. */
export async function POST(
  request: Request,
  { params }: RouteContext<'/api/shop/[shopId]/pictures'>,
) {
  const member = await apiMember((await params).shopId);
  if (member instanceof Response) return member;
  if (Number(request.headers.get('content-length')) > maxPictureBytes) {
    return new Response(null, { status: 413 });
  }
  const bytes = Buffer.from(await request.arrayBuffer());
  const type = pictureType(bytes);
  if (!type || bytes.length > maxPictureBytes) {
    return new Response(null, { status: 415 });
  }
  const id = crypto.randomUUID();
  if (!(await savePicture(member, id, bytes, type))) {
    return new Response(null, { status: 409 });
  }
  return Response.json({ id });
}
