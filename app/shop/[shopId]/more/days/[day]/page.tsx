import { notFound } from 'next/navigation';
import { z } from 'zod';
import { DayPage } from '../../../../../../components/days-page';
import { getDay } from '../../../../../../server/days';
import { requireOwner } from '../../../../../../server/person';

export default async function Page({
  params,
}: PageProps<'/shop/[shopId]/more/days/[day]'>) {
  const { shopId, day } = await params;
  if (shopId === 'demo' || !z.iso.date().safeParse(day).success) notFound();
  return <DayPage day={await getDay(await requireOwner(shopId), day)} />;
}
