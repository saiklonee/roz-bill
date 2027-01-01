import { RealShop } from '../../../components/real-shop';
import { WordsProvider } from '../../../lib/words';
import { getShops, requirePerson, requireShop } from '../../../server/person';

export default async function Layout({
  children,
  params,
}: LayoutProps<'/shop/[shopId]'>) {
  const { shopId } = await params;
  const shop = await requireShop(shopId);
  const { id: userId } = await requirePerson();
  const shops = await getShops();
  return (
    <WordsProvider language={shop.language}>
      <RealShop shop={shop} shops={shops} userId={userId}>
        {children}
      </RealShop>
    </WordsProvider>
  );
}
