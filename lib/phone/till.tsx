'use client';

import { liveQuery } from 'dexie';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { NewBill, Operation } from '../operations';
import { shopDay } from '../rules/shop-day';
import { sampleCustomers, sampleItems, sampleShop } from '../sample';
import type { Customer, OpenedDay, PhoneCopy, PhoneItem } from './copy';
import { PhoneDatabase, type Waiting } from './database';
import { sync } from './sync';

/** All that the screens for selling need. It comes from the phone, never straight from the server. */
export interface Till {
  /** False until this phone has its first copy of the shop. */
  isReady: boolean;
  /** The last try to reach the server did not work. */
  isOffline: boolean;
  shop?: PhoneCopy['shop'];
  /** The last day that was opened. For today, use useShopDay. */
  day: OpenedDay | null;
  /** The letter in the numbers of this phone. */
  letter?: string;
  /** Most sold first. */
  items: PhoneItem[];
  customers: Customer[];
  /** The number that the next bill gets. */
  nextNumber: string;
  waiting: Waiting[];
  /** When the server last took something of this phone, in milliseconds. 0 before the first time. */
  sentAt: number;
  /** Saves the bill on the phone and gives it back with its number. */
  saveBill: (bill: Omit<NewBill, 'number'>) => Promise<NewBill>;
  save: (operation: Operation) => Promise<void>;
  /** Sends what waits and fetches what is new. False without internet. */
  refresh: () => Promise<boolean>;
  retry: (operation: Waiting) => Promise<void>;
}

const TillContext = createContext<Till | null>(null);

export function useTill() {
  const till = useContext(TillContext);
  if (!till) throw new Error('useTill only works inside a shop');
  return till;
}

/** Is the shop open? "unknown" until this phone has its first copy. */
export function useShopDay() {
  const { isReady, day } = useTill();
  const today = shopDay(new Date());
  const isToday = day?.shopDay === today;
  return {
    today,
    state: !isReady
      ? 'unknown'
      : !isToday
        ? 'notOpened'
        : day.isClosed
          ? 'closed'
          : 'open',
    openedAt: isToday ? day.openedAt : undefined,
    /** The last day before today, when nobody counted its cash. */
    notCounted: day && !isToday && !day.isClosed ? day.shopDay : undefined,
  } as const;
}

const inOrder = (items: PhoneItem[]) =>
  items.sort((a, b) => b.sold - a.sold || a.name.localeCompare(b.name));

interface OnPhone {
  about?: Pick<PhoneCopy, 'letter' | 'lastNumber' | 'shop' | 'day'>;
  items: PhoneItem[];
  customers: Customer[];
  waiting: Waiting[];
}

/** The till of a real shop. */
export function PhoneTill({
  shopId,
  userId,
  children,
}: {
  shopId: string;
  userId: string;
  children: ReactNode;
}) {
  const [database] = useState(() => new PhoneDatabase(shopId, userId));
  const [data, setData] = useState<OnPhone>({
    items: [],
    customers: [],
    waiting: [],
  });
  const [isOffline, setOffline] = useState(false);
  const [sentAt, setSentAt] = useState(0);
  const running = useRef<Promise<boolean>>(undefined);

  useEffect(() => {
    // Runs again by itself when one of these tables changes, also from another tab.
    const watching = liveQuery(async () => ({
      about: await database.about.get(1),
      items: inOrder(await database.items.toArray()),
      customers: await database.customers.toArray(),
      waiting: await database.waiting.toArray(),
    })).subscribe({
      next: setData,
      error: (error) => console.error('phone:', error),
    });
    return () => watching.unsubscribe();
  }, [database]);

  const refresh = useCallback(async () => {
    // One at a time. Who asks while it runs also wants what they just saved, so it runs again.
    await running.current;
    running.current ??= sync(database, shopId, userId, () =>
      setSentAt(Date.now()),
    )
      .then(
        () => {
          setOffline(false);
          return true;
        },
        () => {
          setOffline(true);
          return false;
        },
      )
      .finally(() => {
        running.current = undefined;
      });
    return running.current;
  }, [database, shopId, userId]);

  const isWaiting = data.waiting.some((operation) => !operation.refused);
  useEffect(() => {
    // Asks the browser not to throw the bills away when the phone is full.
    void navigator.storage?.persist?.();
    void refresh();
    const seen = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    window.addEventListener('online', seen);
    document.addEventListener('visibilitychange', seen);
    return () => {
      window.removeEventListener('online', seen);
      document.removeEventListener('visibilitychange', seen);
    };
  }, [refresh]);
  useEffect(() => {
    if (!isWaiting) return;
    const timer = setInterval(() => void refresh(), 30_000);
    return () => clearInterval(timer);
  }, [isWaiting, refresh]);

  const till = useMemo<Till>(
    () => ({
      isReady: !!data.about,
      isOffline,
      shop: data.about?.shop,
      day: data.about?.day ?? null,
      letter: data.about?.letter,
      items: data.items,
      customers: data.customers,
      nextNumber: data.about
        ? `${data.about.letter}-${data.about.lastNumber + 1}`
        : '',
      waiting: data.waiting,
      sentAt,
      async saveBill(bill) {
        const saved = await database.saveBill(bill);
        void refresh();
        return saved;
      },
      async save(operation) {
        await database.save(operation);
        void refresh();
      },
      refresh,
      async retry({ order }) {
        await database.waiting.update(order, { refused: undefined });
        await refresh();
      },
    }),
    [data, database, isOffline, sentAt, refresh],
  );
  return <TillContext value={till}>{children}</TillContext>;
}

/** The till of the demo shop. It works like the real one and forgets everything. */
export function DemoTill({ children }: { children: ReactNode }) {
  const [items, setItems] = useState(sampleItems);
  const [customers, setCustomers] = useState(sampleCustomers);
  const [last, setLast] = useState(148);

  const till: Till = {
    isReady: true,
    day: {
      shopDay: shopDay(new Date()),
      openedAt: sampleShop.openedAt,
      isClosed: false,
    },
    letter: 'A',
    isOffline: false,
    shop: sampleShop.settings,
    items,
    customers,
    nextNumber: `A-${last + 1}`,
    waiting: [],
    sentAt: 0,
    async saveBill(bill) {
      setLast(last + 1);
      setCustomers(
        customers.map((customer) =>
          customer.id === bill.customerId
            ? { ...customer, owesPaise: customer.owesPaise + bill.udhaarPaise }
            : customer,
        ),
      );
      return { ...bill, number: `A-${last + 1}` };
    },
    async save({ kind, content }) {
      if (kind === 'customer.create') {
        setCustomers([...customers, { ...content, owesPaise: 0 }]);
      } else if (kind === 'udhaar.receive' || kind === 'customer.phone') {
        setCustomers(
          customers.map((customer) =>
            customer.id !== content.customerId
              ? customer
              : 'phone' in content
                ? { ...customer, phone: content.phone }
                : {
                    ...customer,
                    owesPaise: customer.owesPaise - content.amountPaise,
                  },
          ),
        );
      } else if (kind === 'item.quick_add') {
        setItems([
          ...items,
          {
            ...content,
            picture: 'box',
            colour: 'own',
            photoId: null,
            sold: 0,
            isOut: false,
          },
        ]);
      }
    },
    refresh: async () => true,
    retry: async () => {},
  };
  return <TillContext value={till}>{children}</TillContext>;
}
