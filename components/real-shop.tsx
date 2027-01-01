'use client';

import { useEffect, type ReactNode } from 'react';
import { rememberShop, useAppCopy } from '../lib/phone/app-copy';
import { PhoneTill, useShopDay } from '../lib/phone/till';
import { photoUrl } from '../lib/photo';
import { showTime } from '../lib/show-time';
import { useLanguage, useWords } from '../lib/words';
import type { MyShop } from '../server/shops';
import { ShopFrame } from './shop-frame';

interface Shown {
  shop: MyShop;
  shops: MyShop[];
  userId: string;
  children: ReactNode;
}

/** The frame with the shop and the person from the database. */
export function RealShop({ shop, shops, userId, children }: Shown) {
  useAppCopy();
  useEffect(
    () => rememberShop({ shopId: shop.id, shops, userId }),
    [shop.id, shops, userId],
  );
  return (
    // The key: another shop gets another database on the phone.
    <PhoneTill key={shop.id} shopId={shop.id} userId={userId}>
      <Frame shop={shop} shops={shops}>
        {children}
      </Frame>
    </PhoneTill>
  );
}

function Frame({ shop, shops, children }: Omit<Shown, 'userId'>) {
  const words = useWords();
  const language = useLanguage();
  const { state, openedAt } = useShopDay();
  return (
    <ShopFrame
      shop={{
        id: shop.id,
        name: shop.name,
        isDemo: !!shop.isDemo,
        photo: photoUrl(shop.id, shop.photoId),
        isOpen: state === 'open',
        note:
          state === 'unknown'
            ? words.kinds[shop.kind]
            : state === 'open'
              ? words.openSince(showTime(openedAt!, language))
              : words.closed,
        person: {
          name: shop.personName,
          role: shop.role,
          photo: photoUrl(shop.id, shop.personPhotoId),
        },
        shops,
      }}
    >
      {children}
    </ShopFrame>
  );
}
