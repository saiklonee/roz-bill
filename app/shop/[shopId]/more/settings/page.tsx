import { notFound } from 'next/navigation';
import { SettingsPage } from '../../../../../components/settings-page';
import { requireMember, requireShop } from '../../../../../server/person';
import { getShopSettings } from '../../../../../server/settings';

export default async function Page({
  params,
}: PageProps<'/shop/[shopId]/more/settings'>) {
  const { shopId } = await params;
  if (shopId === 'demo') notFound();
  const member = await requireMember(shopId);
  const shop = await requireShop(shopId);
  return (
    <SettingsPage
      settings={
        member.role === 'owner' ? await getShopSettings(member) : undefined
      }
      profile={{
        name: shop.personName,
        language: shop.language,
        photoId: shop.personPhotoId,
      }}
    />
  );
}
