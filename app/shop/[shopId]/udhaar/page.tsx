import { UdhaarPage } from '../../../../components/udhaar-page';
import { requireMember } from '../../../../server/person';
import { listOwing } from '../../../../server/udhaar';

export default async function Page({
  params,
}: PageProps<'/shop/[shopId]/udhaar'>) {
  const { shopId } = await params;
  return <UdhaarPage owing={await listOwing(await requireMember(shopId))} />;
}
