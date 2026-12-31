import { redirect } from 'next/navigation';
import { Welcome } from '../components/welcome';
import { getAccount } from '../server/person';
import { myShops } from '../server/shops';

export default async function Page() {
  const person = await getAccount();
  if (!person) return <Welcome />;
  const shop = (await myShops(person.id)).find((one) => !one.isDemo);
  redirect(shop ? `/shop/${shop.id}` : '/start');
}
