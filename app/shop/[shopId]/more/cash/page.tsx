import { notFound } from 'next/navigation';
import { CashPage } from '../../../../../components/cash-page';
import { shopDay } from '../../../../../lib/rules/shop-day';
import { getDay } from '../../../../../server/days';
import { requireOwner } from '../../../../../server/person';

export default async function Page({
  params,
}: PageProps<'/shop/[shopId]/more/cash'>) {
  const { shopId } = await params;
  if (shopId === 'demo') notFound();
  const owner = await requireOwner(shopId);
  const { drawer } = await getDay(owner, shopDay(new Date()));
  return <CashPage moves={drawer.moves} />;
}
