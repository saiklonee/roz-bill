import { CommonItemsPage } from '../../../../../components/common-items-page';
import { requireOwner } from '../../../../../server/person';

export default async function Page({
  params,
}: PageProps<'/shop/[shopId]/items/common'>) {
  const { shopId } = await params;
  await requireOwner(shopId);
  return <CommonItemsPage />;
}
