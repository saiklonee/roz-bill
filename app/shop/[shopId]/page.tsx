import { TodayPage } from '../../../components/today-page';
import { shopDay } from '../../../lib/rules/shop-day';
import { sampleNow, sampleToday } from '../../../lib/sample';
import { getDay, getNow } from '../../../server/days';
import { requireOwner } from '../../../server/person';

/** Sales and profit are for the owner. Staff go to the bill page. */
export default async function Page({ params }: PageProps<'/shop/[shopId]'>) {
  const { shopId } = await params;
  if (shopId === 'demo') return <TodayPage day={sampleToday} now={sampleNow} />;
  const owner = await requireOwner(shopId);
  const [day, now] = await Promise.all([
    getDay(owner, shopDay(new Date())),
    getNow(owner),
  ]);
  return <TodayPage day={day} now={now} />;
}
