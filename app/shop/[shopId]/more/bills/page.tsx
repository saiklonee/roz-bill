import { z } from 'zod';
import { BillsPage } from '../../../../../components/bills-page';
import { billsPerPage, listBills } from '../../../../../server/bills';
import { requireMember } from '../../../../../server/person';

export default async function Page({
  params,
  searchParams,
}: PageProps<'/shop/[shopId]/more/bills'>) {
  const { shopId } = await params;
  const member = await requireMember(shopId);
  const search = await searchParams;
  const before = z.iso.datetime().safeParse(search.before);
  const bills = await listBills(member, {
    before: before.success ? new Date(before.data) : undefined,
  });
  return (
    <BillsPage
      bills={bills}
      openId={typeof search.open === 'string' ? search.open : undefined}
      isNewest={!before.success}
      older={bills.length === billsPerPage ? bills.at(-1)?.soldAt : undefined}
    />
  );
}
