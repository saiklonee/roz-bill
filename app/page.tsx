import { redirect } from 'next/navigation';
import { LoginPage } from '../components/login-page';
import { googleIsReady } from '../server/auth';
import { getAccount } from '../server/person';
import { myShops } from '../server/shops';

export default async function Page({ searchParams }: PageProps<'/'>) {
  const person = await getAccount();
  if (!person) {
    return (
      <LoginPage
        ready={googleIsReady()}
        failed={'error' in (await searchParams)}
      />
    );
  }
  const shop = (await myShops(person.id)).find((one) => !one.isDemo);
  redirect(shop ? `/shop/${shop.id}` : '/start');
}
