'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { saveItemsAction } from '../app/shop/[shopId]/actions';
import { categories, commonItems } from '../lib/common-items';
import type { ItemForm } from '../lib/item';
import { useTill } from '../lib/phone/till';
import { toPaise } from '../lib/rules/money';
import { useLanguage, useWords } from '../lib/words';
import { Busy } from './busy';
import { ItemTile } from './item-tile';
import { Page } from './page';
import { useShop } from './shop-frame';
import { toast } from './toast';

/** 40 items to begin with. Writing a price chooses the item. */
export function CommonItemsPage() {
  const words = useWords();
  const language = useLanguage();
  const router = useRouter();
  const shop = useShop();
  const { items, refresh } = useTill();
  const list = `/shop/${shop.id}/items`;
  // The ids stay the same, so sending it twice adds each item once.
  const [ids] = useState(() => commonItems.map(() => crypto.randomUUID()));
  const [prices, setPrices] = useState<Record<number, string>>({});
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  const have = new Set(items.map((item) => item.name));
  const chosen = Object.entries(prices).filter(([, price]) => price.trim());

  async function submit(event: FormEvent) {
    event.preventDefault();
    const adding: ItemForm[] = [];
    for (const [index, typed] of chosen) {
      const common = commonItems[Number(index)]!;
      const pricePaise = toPaise(typed);
      if (pricePaise === undefined) {
        return setProblem(`${common[language]}: ${words.priceWrong}`);
      }
      adding.push({
        id: ids[Number(index)]!,
        name: common[language],
        unit: common.unit,
        picture: common.picture,
        pricePaise,
        barcode: null,
        costPaise: null,
        colour: 'own',
        photoId: null,
        category: categories[common.category][language],
        countsStock: false,
        lowAt: null,
        startStock: 0,
      });
    }
    setProblem('');
    setBusy(true);
    const outcome = await saveItemsAction(shop.id, adding).catch(
      () => 'notSaved',
    );
    setBusy(false);
    if (outcome !== 'saved') return setProblem(words.notSaved);
    toast(words.saved);
    void refresh();
    router.refresh();
    router.push(list);
  }

  return (
    <Page title={words.commonTitle} back={list}>
      <form onSubmit={submit} noValidate className="max-w-4xl">
        <p className="text-muted">{words.commonText}</p>
        <ul className="mt-3 grid gap-x-8 lg:grid-cols-2">
          {commonItems.map((common, index) =>
            have.has(common.en) || have.has(common.hi) ? null : (
              <li
                key={common.en}
                className="flex items-center gap-3 border-b border-line py-2"
              >
                <ItemTile
                  picture={common.picture}
                  className="size-11 rounded-[10px]"
                />
                <span className="min-w-0 flex-1 leading-[1.35]">
                  <span className="block font-semibold">
                    {common[language]}
                  </span>
                  <span className="block text-[13px] text-muted">
                    {words.soldAs[common.unit]}
                  </span>
                </span>
                <input
                  aria-label={words.priceFor(common[language])}
                  placeholder="₹"
                  inputMode="decimal"
                  autoComplete="off"
                  value={prices[index] ?? ''}
                  onChange={(event) =>
                    setPrices({ ...prices, [index]: event.target.value })
                  }
                  className="field h-11 w-24 rounded-xl px-3 text-right text-base placeholder:text-muted"
                />
              </li>
            ),
          )}
        </ul>
        <div className="sticky -bottom-5 -mx-1 bg-canvas px-1 pt-3 pb-3 lg:-bottom-6 lg:bg-panel lg:pb-6">
          <p role="alert" className="mb-2 font-semibold empty:hidden">
            {problem}
          </p>
          <button
            disabled={busy || chosen.length === 0}
            className="go h-[54px] w-full max-w-xl rounded-[13px] text-base font-semibold"
          >
            {busy ? (
              <Busy>{words.saving}</Busy>
            ) : chosen.length > 0 ? (
              words.addThese(chosen.length)
            ) : (
              words.addItems
            )}
          </button>
        </div>
      </form>
    </Page>
  );
}
