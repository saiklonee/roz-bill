import { ItemsPage } from '../../../../components/items-page';
import { sampleOwnerItems } from '../../../../lib/sample';
import { listItems } from '../../../../server/items';
import { requireOwner } from '../../../../server/person';

export default async function Page({
  params,
}: PageProps<'/shop/[shopId]/items'>) {
  const { shopId } = await params;
  if (shopId === 'demo') return <ItemsPage items={sampleOwnerItems} />;
  return <ItemsPage items={await listItems(await requireOwner(shopId))} />;
}
