import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AdminPage } from '../../components/admin-page';
import { adminCounts, isAdmin } from '../../server/admin';
import { getAccount } from '../../server/person';

export const metadata: Metadata = { title: 'RozBill: shops' };

/** Everyone else gets "not found", so nobody learns that this page exists. */
export default async function Page() {
  if (!isAdmin(await getAccount())) notFound();
  return <AdminPage counts={await adminCounts()} />;
}
