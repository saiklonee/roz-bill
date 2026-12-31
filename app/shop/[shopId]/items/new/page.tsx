import { NewItemPage } from '../../../../../components/new-item-page';
import { barcode } from '../../../../../lib/item';
import { requireOwner } from '../../../../../server/person';

export default async function Page({
  params,
  searchParams,
}: PageProps<'/shop/[shopId]/items/new'>) {
  const { shopId } = await params;
  if (shopId !== 'demo') await requireOwner(shopId);
  const code = barcode.safeParse((await searchParams).code);
  return <NewItemPage code={code.data} />;
}
