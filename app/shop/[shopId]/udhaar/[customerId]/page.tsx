import { notFound } from 'next/navigation';
import { z } from 'zod';
import { CustomerPage } from '../../../../../components/customer-page';
import { sampleChanges } from '../../../../../lib/sample';
import { requireMember } from '../../../../../server/person';
import { listChanges } from '../../../../../server/udhaar';

export default async function Page({
  params,
}: PageProps<'/shop/[shopId]/udhaar/[customerId]'>) {
  const { shopId, customerId } = await params;
  if (shopId === 'demo') {
    return (
      <CustomerPage
        customerId={customerId}
        changes={sampleChanges(customerId)}
      />
    );
  }
  const member = await requireMember(shopId);
  if (!z.uuid().safeParse(customerId).success) notFound();
  // A customer who is not here can still wait on the phone, so the page asks the phone.
  return (
    <CustomerPage
      customerId={customerId}
      changes={await listChanges(member, customerId)}
    />
  );
}
