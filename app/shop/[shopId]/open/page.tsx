import { notFound } from 'next/navigation';
import { OpenShop } from '../../../../components/open-shop';

export default async function Page({
  params,
}: PageProps<'/shop/[shopId]/open'>) {
  // The demo shop is always open.
  if ((await params).shopId === 'demo') notFound();
  return <OpenShop />;
}
