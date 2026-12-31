import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import type { MyShop } from '../../server/shops';

/** What the frame needs to open a shop without the server. */
export interface KnownShop {
  shopId: string;
  shops: MyShop[];
  userId: string;
}

const key = 'shop';

/** The shop that was open last on this phone. */
export const rememberShop = (known: KnownShop) =>
  localStorage.setItem(key, JSON.stringify(known));
export const forgetShop = () => localStorage.removeItem(key);
/** As text, or null. */
export const readKnownShop = () => localStorage.getItem(key);

/** Keeps a copy of the app itself on the phone, so that it opens without internet. */
export function useAppCopy() {
  const path = usePathname();
  useEffect(() => {
    if (!navigator.serviceWorker || process.env.NODE_ENV !== 'production') {
      return;
    }
    const isFirst = !navigator.serviceWorker.controller;
    const registering = navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .catch((error) => void console.error('app copy:', error));
    // The new version has started, so the page must be of the same version.
    const onChange = () => {
      if (!isFirst) location.reload();
    };
    const onSeen = async () => {
      if (document.visibilityState !== 'visible') return;
      // Fails without internet, and that is fine.
      await (await registering)?.update().catch(() => {});
    };
    navigator.serviceWorker.addEventListener('controllerchange', onChange);
    document.addEventListener('visibilitychange', onSeen);
    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', onChange);
      document.removeEventListener('visibilitychange', onSeen);
    };
  }, []);

  useEffect(() => {
    // Someone just went to another page: no bill is open and nothing is typed. The only
    // moment when a new version may start.
    void navigator.serviceWorker
      ?.getRegistration()
      .then((found) => found?.waiting?.postMessage('start'));
  }, [path]);
}
