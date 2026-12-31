import { DaysPage } from '../../../../../components/days-page';
import { listDays } from '../../../../../server/days';
import { requireOwner } from '../../../../../server/person';

export default async function Page({
  params,
}: PageProps<'/shop/[shopId]/more/days'>) {
  const { shopId } = await params;
  return <DaysPage days={await listDays(await requireOwner(shopId))} />;
}
