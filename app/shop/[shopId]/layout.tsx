import { DemoShop } from '../../../components/demo-shop';
import { RealShop } from '../../../components/real-shop';
import { WordsProvider } from '../../../lib/words';
import { requirePerson, requireShop } from '../../../server/person';
import { myShops } from '../../../server/shops';

export default async function Layout({
  children,
  params,
}: LayoutProps<'/shop/[shopId]'>) {
  const { shopId } = await params;
  if (shopId === 'demo') return <DemoShop>{children}</DemoShop>;

  const shop = await requireShop(shopId);
  const { id: userId } = await requirePerson();
  const shops = await myShops(userId);
  return (
    <WordsProvider language={shop.language}>
      <RealShop shop={shop} shops={shops} userId={userId}>
        {children}
      </RealShop>
    </WordsProvider>
  );
}
