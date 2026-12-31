import { ItemsPage } from '../../../../components/items-page';
import { listItems } from '../../../../server/items';
import { requireOwner } from '../../../../server/person';

export default async function Page({
  params,
}: PageProps<'/shop/[shopId]/items'>) {
  const { shopId } = await params;
  return <ItemsPage items={await listItems(await requireOwner(shopId))} />;
}
