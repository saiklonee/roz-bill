import { notFound } from 'next/navigation';
import { Parts } from '../../components/parts';

/** Every part on one page, to compare light and dark. Only while building. */
export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <Parts />;
}
