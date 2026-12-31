import { FirstDay } from '../../components/first-day';
import { requireAccount } from '../../server/person';

export default async function Page() {
  const person = await requireAccount();
  return <FirstDay personId={person.id} />;
}
