import type { Metadata } from 'next';
import { DemoStart } from '../../components/demo-start';

export const metadata: Metadata = { title: 'RozBill demo' };

/** Makes nothing by itself: programs that only look at a link do not run the page. */
export default function Page() {
  return <DemoStart />;
}
