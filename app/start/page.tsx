import { FirstDay } from '../../components/first-day';
import { requirePerson } from '../../server/person';

export default async function Page() {
  const person = await requirePerson();
  return <FirstDay personId={person.id} />;
}
