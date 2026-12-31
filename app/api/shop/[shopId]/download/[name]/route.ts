import { shopDay } from '../../../../../../lib/rules/shop-day';
import { download, isDownloadName } from '../../../../../../server/download';
import { apiMember } from '../../../../../../server/person';

/** One list of the shop as a CSV file, for the owner. */
export async function GET(
  _: Request,
  { params }: RouteContext<'/api/shop/[shopId]/download/[name]'>,
) {
  const { shopId, name } = await params;
  const member = await apiMember(shopId);
  if (member instanceof Response) return member;
  if (member.role !== 'owner' || !isDownloadName(name)) {
    return new Response(null, { status: 404 });
  }
  const file = await download(member, name);
  // As a stream, because Vercel does not send more than 4.5 MB in one piece.
  return new Response(new Blob([file]).stream(), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="rozbill-${name}-${shopDay(new Date())}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
