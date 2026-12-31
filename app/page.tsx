import { redirect } from 'next/navigation';
import { Welcome } from '../components/welcome';
import { getPerson } from '../server/person';
import { myShops } from '../server/shops';

export default async function Page() {
  const person = await getPerson();
  if (!person) return <Welcome />;
  const [shop] = await myShops(person.id);
  redirect(shop ? `/shop/${shop.id}` : '/start');
}
