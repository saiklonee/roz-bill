import { BillPage, PracticeBill } from '../../../../components/bill-page';

export default async function Page({
  searchParams,
}: PageProps<'/shop/[shopId]/bill'>) {
  return (await searchParams).practice ? <PracticeBill /> : <BillPage />;
}
