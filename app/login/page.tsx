import { redirect } from 'next/navigation';
import { LoginPage } from '../../components/login-page';
import { loginIsReady } from '../../server/auth';
import { getPerson } from '../../server/person';

export default async function Page({ searchParams }: PageProps<'/login'>) {
  if (await getPerson()) redirect('/');
  return (
    <LoginPage
      ready={loginIsReady()}
      failed={'error' in (await searchParams)}
    />
  );
}
