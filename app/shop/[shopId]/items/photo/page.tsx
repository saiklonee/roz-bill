import { notFound } from 'next/navigation';
import { BillPhotoPage } from '../../../../../components/bill-photo-page';
import { requireOwner, requireShop } from '../../../../../server/person';
import { canReadBills } from '../../../../../server/read-bill';

export default async function Page({
  params,
}: PageProps<'/shop/[shopId]/items/photo'>) {
  const { shopId } = await params;
  await requireOwner(shopId);
  if (!(await requireShop(shopId)).isDemo && !canReadBills()) notFound();
  return <BillPhotoPage />;
}
