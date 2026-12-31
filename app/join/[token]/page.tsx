import type { Metadata } from 'next';
import { JoinPage } from '../../../components/join-page';
import { LoginPage } from '../../../components/login-page';
import { googleIsReady, loginIsReady } from '../../../server/auth';
import { getAccount } from '../../../server/person';
import { invitedShop } from '../../../server/staff';

export const metadata: Metadata = {
  title: 'RozBill',
  robots: { index: false },
};

/** Opening the link does not use it up: WhatsApp opens it too, to show a preview. */
export default async function Page({
  params,
  searchParams,
}: PageProps<'/join/[token]'>) {
  const { token } = await params;
  const person = await getAccount();
  const shopName = loginIsReady() ? await invitedShop(token) : undefined;
  if (!shopName) return <JoinPage token={token} />;
  if (!person) {
    return (
      <LoginPage
        ready={googleIsReady()}
        failed={'error' in (await searchParams)}
        joining={{ shopName, path: `/join/${token}` }}
      />
    );
  }
  return (
    <JoinPage
      token={token}
      shopName={shopName}
      person={{ name: person.name, email: person.email }}
    />
  );
}
