import { notFound } from 'next/navigation';
import { ItemPage } from '../../../../../components/item-page';
import { sampleOwnerItems } from '../../../../../lib/sample';
import { findItem } from '../../../../../server/items';
import { requireOwner } from '../../../../../server/person';

export default async function Page({
  params,
}: PageProps<'/shop/[shopId]/items/[itemId]'>) {
  const { shopId, itemId } = await params;
  if (shopId === 'demo') {
    const item = sampleOwnerItems.find((one) => one.id === itemId);
    if (!item) notFound();
    return <ItemPage item={item} changes={[]} />;
  }
  const found = await findItem(await requireOwner(shopId), itemId);
  if (!found) notFound();
  return <ItemPage {...found} />;
}
