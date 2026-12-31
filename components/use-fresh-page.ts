import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useTill } from '../lib/phone/till';

/**
 * Asks the server for this page again when something of this phone was sent, and when someone
 * looks at the phone again: another phone may have made bills meanwhile.
 */
export function useFreshPage() {
  const router = useRouter();
  const { waiting } = useTill();
  const before = useRef(waiting.length);
  useEffect(() => {
    if (waiting.length < before.current) router.refresh();
    before.current = waiting.length;
  }, [waiting.length, router]);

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
