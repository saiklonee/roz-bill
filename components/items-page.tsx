'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { isLow, type OwnerItem } from '../lib/item';
import { photoUrl } from '../lib/photo';
import { showPrice, showQuantity } from '../lib/show-quantity';
import { useWords } from '../lib/words';
import { Icon } from './icon';
import { GroupChips, useItemGroups } from './item-groups';
import { ItemTile } from './item-tile';
import { Page } from './page';
import { ScanWindow } from './scan-window';
import { SearchField } from './search-field';
import { useShop } from './shop-frame';

const addClass =
  'second touch flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl px-3 py-1.5 text-[15px] leading-tight font-semibold lg:flex-none lg:px-4 lg:text-[14px]';

export function ItemsPage({
  items,
  hasPhotos,
  isLowFirst = false,
}: {
  items: OwnerItem[];
  /** Photos of supplier bills can be read. */
  hasPhotos: boolean;
  /** Starts with what is running low. */
  isLowFirst?: boolean;
}) {
  const words = useWords();
  const shop = useShop();
  const router = useRouter();
  const base = `/shop/${shop.id}/items`;
  const [find, setFind] = useState('');
  const { isIn, ...groups } = useItemGroups(items, isLowFirst);
  const [isScanning, setScanning] = useState(false);

  const typed = find.trim().toLowerCase();
  // Someone who types looks for it in all items.
  const shown = items.filter((item) =>
    typed
      ? item.name.toLowerCase().includes(typed) || item.barcode === typed
      : isIn(item),
  );

  function open(code: string) {
    const item = items.find((one) => one.barcode === code);
    router.push(
      item
        ? `${base}/${item.id}`
        : `${base}/new?code=${encodeURIComponent(code)}`,
    );
  }

  return (
    <Page
      title={words.pages.items}
      action={
        items.length > 0 && (
          <Link
            href={`${base}/new`}
            className="go flex h-11 items-center gap-2 rounded-xl px-4 font-semibold"
          >
            <Icon name="plus" />
            {words.addItem}
          </Link>
        )
      }
    >
      {items.length === 0 ? (
        <div className="grid max-w-md gap-3">
          <p className="mb-2 text-muted">{words.noItemsYet}</p>
          <Link
            href={`${base}/common`}
            className="go rounded-xl p-3.5 text-center font-semibold"
          >
            {words.commonItems}
          </Link>
          <Link
            href={`${base}/new`}
            className="second rounded-xl p-3.5 text-center font-semibold"
          >
            {words.addItem}
          </Link>
          <button
            type="button"
            onClick={() => setScanning(true)}
            className="second rounded-xl p-3.5 text-center font-semibold"
          >
            {words.scanTitle}
          </button>
          {hasPhotos && (
            <Link
              href={`${base}/photo`}
              className="second rounded-xl p-3.5 text-center font-semibold"
            >
              {words.billPhoto}
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className="flex gap-2">
            <SearchField value={find} onChange={setFind} />
            <button
              type="button"
              onClick={() => setScanning(true)}
              className="second flex h-12 items-center gap-[9px] rounded-xl px-4 font-semibold"
            >
              <Icon name="scan" size={20} />
              {words.scan}
            </button>
          </div>
          <div className="mt-2 flex gap-2">
            {hasPhotos && (
              <Link href={`${base}/photo`} className={addClass}>
                <Icon name="camera" size={20} />
                {words.billPhoto}
              </Link>
            )}
            <Link href={`${base}/common`} className={addClass}>
              <Icon name="plus" />
              {words.commonItems}
            </Link>
          </div>
          <GroupChips
            {...groups}
            className="-mx-4 mt-3 px-4 lg:mx-0 lg:px-0.5"
          />
          <ul className="rows mt-2 lg:grid lg:grid-cols-2 lg:[&>li:nth-child(2)]:border-t-0 lg:[&>li:nth-child(odd)]:border-r-(--line) lg:[&>li:nth-child(odd)]:border-r">
            {shown.map((item) => (
              <li key={item.id}>
                <Link
                  href={`${base}/${item.id}`}
                  className="quiet flex items-center gap-3 px-4 py-2.5"
                >
                  <ItemTile
                    picture={item.picture}
                    colour={item.colour}
                    photo={photoUrl(shop.id, item.photoId)}
                    className="size-12 rounded-[10px]"
                  />
                  <span className="min-w-0 flex-1 leading-[1.35]">
                    <span className="line-clamp-2 font-semibold">
                      {item.name}
                    </span>
                    <span className="block text-muted">
                      {showPrice(words, item)}
                      {item.addedByStaff && ` · ${words.fromStaff}`}
                    </span>
                  </span>
                  {item.countsStock && <Left item={item} />}
                  <span className="text-muted">
                    <Icon name="right" size={16} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {shown.length === 0 && (
            <p className="mt-4 text-muted">
              {!typed ? words.noLow : words.noItem}
            </p>
          )}
        </>
      )}
      {isScanning && (
        <ScanWindow onCode={open} onClose={() => setScanning(false)} />
      )}
    </Page>
  );
}

/** What is left. Orange when it is short. */
export function Left({
  item,
  isBig = false,
}: {
  item: OwnerItem;
  isBig?: boolean;
}) {
  const words = useWords();
  return (
    <span
      className={`shrink-0 ${isBig ? 'text-2xl font-semibold' : 'text-[13px]'} ${isLow(item) ? 'rounded-lg bg-short-bg px-2 py-1 font-semibold text-short' : isBig ? '' : 'text-muted'}`}
    >
      {words.stockLeft(showQuantity(Math.max(item.left, 0), item.unit))}
    </span>
  );
}
