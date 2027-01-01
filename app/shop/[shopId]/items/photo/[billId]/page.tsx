import { notFound } from 'next/navigation';
import { CheckBillPage } from '../../../../../../components/check-bill-page';
import { listItems } from '../../../../../../server/items';
import { requireOwner } from '../../../../../../server/person';
import { findSupplierBill } from '../../../../../../server/supplier-bills';

export default async function Page({
  params,
}: PageProps<'/shop/[shopId]/items/photo/[billId]'>) {
  const { shopId, billId } = await params;
  const owner = await requireOwner(shopId);
  const bill = await findSupplierBill(owner, billId);
  if (!bill) notFound();
  return <CheckBillPage bill={bill} items={await listItems(owner)} />;
}
