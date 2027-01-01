import { ItemsPage } from '../../../../components/items-page';
import { listItems } from '../../../../server/items';
import { requireOwner, requireShop } from '../../../../server/person';
import { canReadBills } from '../../../../server/read-bill';

export default async function Page({
  params,
  searchParams,
}: PageProps<'/shop/[shopId]/items'>) {
  const { shopId } = await params;
  const items = await listItems(await requireOwner(shopId));
  const { isDemo } = await requireShop(shopId);
  return (
    <ItemsPage
      items={items}
      hasPhotos={isDemo || canReadBills()}
      isLowFirst={'low' in (await searchParams)}
    />
  );
}
