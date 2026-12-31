import { redirect } from 'next/navigation';
import { LoginPage } from '../../components/login-page';
import { googleIsReady } from '../../server/auth';
import { getAccount } from '../../server/person';

export default async function Page({ searchParams }: PageProps<'/login'>) {
  if (await getAccount()) redirect('/');
  return (
    <LoginPage
      ready={googleIsReady()}
      failed={'error' in (await searchParams)}
    />
  );
}
