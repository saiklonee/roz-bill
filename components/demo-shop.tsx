'use client';

import type { ReactNode } from 'react';
import { DemoTill } from '../lib/phone/till';
import { sampleShop, sampleToday } from '../lib/sample';
import { showTime } from '../lib/show-time';
import { useLanguage, useWords } from '../lib/words';
import { ShopFrame } from './shop-frame';

/** The sample shop, without a login or a database. Stage 9 makes a real demo shop of it. */
export function DemoShop({ children }: { children: ReactNode }) {
  const words = useWords();
  const time = showTime(sampleShop.openedAt, useLanguage());
  return (
    <DemoTill>
      <ShopFrame
        shop={{
          id: 'demo',
          name: sampleShop.name,
          note: words.openSince(time),
          person: { name: sampleShop.person, role: 'owner' },
          counts: {
            items: sampleShop.itemCount,
            udhaar: sampleToday.udhaar.customerCount,
          },
          shops: [],
        }}
      >
        {children}
      </ShopFrame>
    </DemoTill>
  );
}
