import { notFound } from 'next/navigation';
import { z } from 'zod';
import { BillsPage } from '../../../../../components/bills-page';
import { billsPerPage, listBills } from '../../../../../server/bills';
import { requireMember } from '../../../../../server/person';

export default async function Page({
  params,
  searchParams,
}: PageProps<'/shop/[shopId]/more/bills'>) {
  const { shopId } = await params;
  if (shopId === 'demo') notFound();
  const member = await requireMember(shopId);
  const before = z.iso.datetime().safeParse((await searchParams).before);
  const bills = await listBills(member, {
    before: before.success ? new Date(before.data) : undefined,
  });
  return (
    <BillsPage
      bills={bills}
      isNewest={!before.success}
      older={bills.length === billsPerPage ? bills.at(-1)?.soldAt : undefined}
    />
  );
}
