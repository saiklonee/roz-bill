'use client';

import type { ReactNode } from 'react';
import { useWords } from '../lib/words';
import type { MyShop } from '../server/shops';
import { ShopFrame } from './shop-frame';

/** The frame with the shop and the person from the database. */
export function RealShop({
  shop,
  shops,
  children,
}: {
  shop: MyShop;
  shops: MyShop[];
  children: ReactNode;
}) {
  const words = useWords();
  return (
    <ShopFrame
      shop={{
        id: shop.id,
        name: shop.name,
        // "Open since" comes in stage 7.
        note: words.kinds[shop.kind],
        person: { name: shop.personName, role: shop.role },
        shops,
      }}
    >
      {children}
    </ShopFrame>
  );
}
