import { notFound } from 'next/navigation';
import { z } from 'zod';
import { ClosePage } from '../../../../components/close-page';
import { shopDay } from '../../../../lib/rules/shop-day';
import { quietPhones } from '../../../../server/days';
import { requireOwner } from '../../../../server/person';

export default async function Page({
  params,
  searchParams,
}: PageProps<'/shop/[shopId]/close'>) {
  const { shopId } = await params;
  if (shopId === 'demo') notFound();
  const owner = await requireOwner(shopId);
  const today = shopDay(new Date());
  // Without a day it is today. An older day was not closed in the evening.
  const day = z.iso.date().safeParse((await searchParams).day);
  return (
    <ClosePage
      shopDay={day.success && day.data < today ? day.data : today}
      phones={await quietPhones(owner)}
    />
  );
}
