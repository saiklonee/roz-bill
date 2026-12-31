'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useSyncExternalStore } from 'react';
import { readKnownShop, type KnownShop } from '../lib/phone/app-copy';
import { useShopDay } from '../lib/phone/till';
import { useWords, WordsProvider } from '../lib/words';
import { BillPage, PracticeBill } from './bill-page';
import { BillsPage } from './bills-page';
import { CashPage } from './cash-page';
import { CustomerPage } from './customer-page';
import { Front } from './front';
import { MorePage } from './more-page';
import { OpenShop } from './open-shop';
import { Page } from './page';
import { RealShop } from './real-shop';
import { useShop } from './shop-frame';
import { UdhaarPage } from './udhaar-page';

/** The app without the server. Which shop and which page comes from the phone and the address. */
export function OfflineApp() {
  // Undefined while the server makes this page: it does not know the phone.
  const text = useSyncExternalStore(
    () => () => {},
    readKnownShop,
    () => undefined,
  );
  if (text === undefined) return null;
  return (
    <Suspense>
      <KnownApp known={text ? (JSON.parse(text) as KnownShop) : undefined} />
    </Suspense>
  );
}

function KnownApp({ known }: { known?: KnownShop }) {
  const words = useWords();
  const path = usePathname();
  const [, id, page = ''] = /^\/shop\/([^/]+)(.*)$/.exec(path) ?? [];
  const shop = known?.shops.find((one) => one.id === id);

  // The home screen opens "/". Selling is what someone without internet comes for.
  const start =
    known && path === '/' ? `/shop/${known.shopId}/bill` : undefined;
  useEffect(() => {
    if (start) location.replace(start);
  }, [start]);

  if (start) return null;
  if (!known || !shop) {
    return (
      <Front title={words.noInternet}>
        <p className="mt-3 text-muted">{words.firstNeedsInternet}</p>
        <TryAgain />
      </Front>
    );
  }
  return (
    <WordsProvider language={shop.language}>
      <RealShop shop={shop} shops={known.shops} userId={known.userId}>
        <OfflinePage page={page} />
      </RealShop>
    </WordsProvider>
  );
}

function OfflinePage({ page }: { page: string }) {
  const { state } = useShopDay();
  const isPractice = !!useSearchParams().get('practice');
  const isOwner = useShop().person.role === 'owner';
  if (page === '/bill') return isPractice ? <PracticeBill /> : <BillPage />;
  if (page === '/more') return <MorePage />;
  if (page === '/more/bills') {
    return <BillsPage bills={[]} isNewest isOnlyPhone />;
  }
  if (page === '/udhaar') return <UdhaarPage owing={[]} />;
  if (page.startsWith('/udhaar/')) {
    return (
      <CustomerPage
        customerId={page.slice('/udhaar/'.length)}
        changes={[]}
        isOnlyPhone
      />
    );
  }
  if (page === '/more/cash' && isOwner) return <CashPage moves={[]} />;
  if (page === '/open' || (page === '' && state === 'notOpened')) {
    return <OpenShop />;
  }
  return <NeedsInternet />;
}

function NeedsInternet() {
  const words = useWords();
  return (
    <Page title={words.noInternet}>
      <div className="max-w-md">
        <p className="text-muted">{words.pageNeedsInternet}</p>
        <Link
          href={`/shop/${useShop().id}/bill`}
          className="go touch mt-5 block rounded-xl p-3.5 font-semibold"
        >
          {words.newBill}
        </Link>
        <TryAgain />
      </div>
    </Page>
  );
}

function TryAgain() {
  const words = useWords();
  useEffect(() => {
    // "online" only means that there is some network, so ask the server first.
    const again = () =>
      fetch('/sw.js', { method: 'HEAD', cache: 'no-store' }).then(
        () => location.reload(),
        () => {},
      );
    window.addEventListener('online', again);
    return () => window.removeEventListener('online', again);
  }, []);
  return (
    <button
      type="button"
      onClick={() => location.reload()}
      className="raised touch mt-3 w-full rounded-xl p-3.5 text-center font-semibold"
    >
      {words.tryAgain}
    </button>
  );
}
