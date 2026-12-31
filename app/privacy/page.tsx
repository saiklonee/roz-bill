import type { Metadata } from 'next';
import { PrivacyPage } from '../../components/privacy-page';

export const metadata: Metadata = { title: 'RozBill: privacy' };

export default function Page() {
  return <PrivacyPage />;
}
