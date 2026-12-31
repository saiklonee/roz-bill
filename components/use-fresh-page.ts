import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useTill } from '../lib/phone/till';

/** Longer than a page takes to load. */
const justNow = 10_000;

/**
 * Asks the server for this page again when something of this phone was sent, and when someone
 * looks at the phone again: another phone may have made bills meanwhile.
 */
export function useFreshPage() {
  const router = useRouter();
  const { sentAt } = useTill();
  useEffect(() => {
    // Also when it was sent just before this page came on the screen. The server may have made
    // the page earlier than that, for example Today without the cash of the opening.
    // A page that the browser asked for after that is fresh. Asking again would only do harm:
    // without internet it loads the page once more and loses what someone typed.
    const askedBefore = performance.timeOrigin < sentAt;
    if (askedBefore && Date.now() - sentAt < justNow) router.refresh();
  }, [sentAt, router]);

  useEffect(() => {
    const onSeen = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        router.refresh();
      }
    };
    document.addEventListener('visibilitychange', onSeen);
    return () => document.removeEventListener('visibilitychange', onSeen);
  }, [router]);
}
