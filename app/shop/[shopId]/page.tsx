import { redirect } from 'next/navigation';
import { TodayPage } from '../../../components/today-page';
import { requireShop } from '../../../server/person';

export default async function Page({ params }: PageProps<'/shop/[shopId]'>) {
  const { shopId } = await params;
  if (shopId !== 'demo') {
    // Sales and profit are for the owner.
    const { role } = await requireShop(shopId);
    if (role !== 'owner') redirect(`/shop/${shopId}/bill`);
  }
  return <TodayPage />;
}
