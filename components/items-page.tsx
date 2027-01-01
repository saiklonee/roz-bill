'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { isLow, type OwnerItem } from '../lib/item';
import { photoUrl } from '../lib/photo';
import { showPrice, showQuantity } from '../lib/show-quantity';
import { useWords } from '../lib/words';
import { GlideGroup } from './glide-group';
import { Icon } from './icon';
import { ItemTile } from './item-tile';
import { Page } from './page';
import { ScanWindow } from './scan-window';
import { SearchField } from './search-field';
import { useShop } from './shop-frame';

export function ItemsPage({
  items,
  hasPhotos,
}: {
  items: OwnerItem[];
  /** Photos of supplier bills can be read. */
  hasPhotos: boolean;
}) {
  const words = useWords();
  const shop = useShop();
  const router = useRouter();
  const base = `/shop/${shop.id}/items`;
  const [find, setFind] = useState('');
  const [onlyLow, setOnlyLow] = useState(false);
  const [isScanning, setScanning] = useState(false);

  const typed = find.trim().toLowerCase();
  const low = items.filter(isLow);
  const shown = (onlyLow ? low : items).filter(
    (item) => item.name.toLowerCase().includes(typed) || item.barcode === typed,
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
            className="raised rounded-xl p-3.5 text-center font-semibold"
          >
            {words.addItem}
          </Link>
          <button
            type="button"
            onClick={() => setScanning(true)}
            className="raised rounded-xl p-3.5 text-center font-semibold"
          >
            {words.scanTitle}
          </button>
          {hasPhotos && (
            <Link
              href={`${base}/photo`}
              className="raised rounded-xl p-3.5 text-center font-semibold"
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
              className="raised flex h-12 items-center gap-[9px] rounded-xl px-4 font-semibold"
            >
              <Icon name="scan" size={20} />
              {words.scan}
            </button>
          </div>
          {hasPhotos && (
            <Link
              href={`${base}/photo`}
              className="raised touch mt-3 flex h-12 shrink-0 items-center justify-center gap-[9px] rounded-xl px-4 font-semibold lg:w-fit"
            >
              <Icon name="camera" size={20} />
              {words.billPhoto}
            </Link>
          )}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <GlideGroup label={words.pages.items}>
              {[false, true].map((isLowOnes) => (
                <button
                  key={String(isLowOnes)}
                  type="button"
                  aria-pressed={onlyLow === isLowOnes}
                  onClick={() => setOnlyLow(isLowOnes)}
                  className="touch relative h-9 rounded-[10px] px-3.5 font-semibold text-muted aria-pressed:text-ink"
                >
                  {isLowOnes ? words.lowStock : words.allItems}{' '}
                  <span className="font-normal text-muted">
                    {isLowOnes ? low.length : items.length}
                  </span>
                </button>
              ))}
            </GlideGroup>
            <Link
              href={`${base}/common`}
              className="quiet touch flex h-11 items-center rounded-xl px-3 text-accent max-sm:-ml-3"
            >
              {words.commonItems}
            </Link>
          </div>
          <ul className="mt-3 grid gap-x-6 lg:grid-cols-2">
            {shown.map((item) => (
              <li key={item.id} className="border-b border-line">
                <Link
                  href={`${base}/${item.id}`}
                  className="quiet -mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5"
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
              {onlyLow && !typed ? words.noLow : words.noItem}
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
export function Left({ item }: { item: OwnerItem }) {
  const words = useWords();
  return (
    <span
      className={`shrink-0 text-[13px] ${isLow(item) ? 'rounded-lg bg-short-bg px-2 py-1 font-semibold text-short' : 'text-muted'}`}
    >
      {words.stockLeft(showQuantity(Math.max(item.left, 0), item.unit))}
    </span>
  );
}
