import { StaffPage } from '../../../../../components/staff-page';
import { requireOwner } from '../../../../../server/person';
import { getStaff } from '../../../../../server/staff';

export default async function Page({
  params,
}: PageProps<'/shop/[shopId]/more/staff'>) {
  const { shopId } = await params;
  return <StaffPage staff={await getStaff(await requireOwner(shopId))} />;
}
