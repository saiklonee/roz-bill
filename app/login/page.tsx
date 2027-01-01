import { redirect } from 'next/navigation';

/** The login was a page of its own once. Old links still work. */
export default function Page() {
  redirect('/');
}
