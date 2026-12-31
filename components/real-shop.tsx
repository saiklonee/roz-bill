'use client';

import type { ReactNode } from 'react';
import { PhoneTill } from '../lib/phone/till';
import { photoUrl } from '../lib/photo';
import { useWords } from '../lib/words';
import type { MyShop } from '../server/shops';
import { ShopFrame } from './shop-frame';

/** The frame with the shop and the person from the database. */
export function RealShop({
  shop,
  shops,
  userId,
  children,
}: {
  shop: MyShop;
  shops: MyShop[];
  userId: string;
  children: ReactNode;
}) {
  const words = useWords();
  return (
    // The key: another shop gets another database on the phone.
    <PhoneTill key={shop.id} shopId={shop.id} userId={userId}>
      <ShopFrame
        shop={{
          id: shop.id,
          name: shop.name,
          photo: photoUrl(shop.id, shop.photoId),
          // "Open since" comes in stage 7.
          note: words.kinds[shop.kind],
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
    </PhoneTill>
  );
}
