import { notFound } from 'next/navigation';
import { DaysPage } from '../../../../../components/days-page';
import { listDays } from '../../../../../server/days';
import { requireOwner } from '../../../../../server/person';

export default async function Page({
  params,
}: PageProps<'/shop/[shopId]/more/days'>) {
  const { shopId } = await params;
  if (shopId === 'demo') notFound();
  return <DaysPage days={await listDays(await requireOwner(shopId))} />;
}
