'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import {
  archiveItemAction,
  correctStockAction,
} from '../app/shop/[shopId]/actions';
import type { OwnerItem } from '../lib/item';
import { useTill } from '../lib/phone/till';
import { photoUrl } from '../lib/photo';
import { formatMoney, toQuantity } from '../lib/rules/money';
import { shopDay } from '../lib/rules/shop-day';
import { showPrice, showQuantity } from '../lib/show-quantity';
import { showDay, showTime } from '../lib/show-time';
import { useLanguage, useWords } from '../lib/words';
import type { StockChange } from '../server/items';
import { Busy } from './busy';
import { Field, numberInput } from './field';
import { ItemForm } from './item-form';
import { ItemTile } from './item-tile';
import { Left } from './items-page';
import { Modal } from './modal';
import { Page } from './page';
import { useShop } from './shop-frame';
import { toast } from './toast';

const buttonClass =
  'second touch h-12 rounded-xl px-4 text-center font-semibold';

export function ItemPage({
  item,
  changes,
}: {
  item: OwnerItem;
  changes: StockChange[];
}) {
  const words = useWords();
  const language = useLanguage();
  const router = useRouter();
  const shop = useShop();
  const { refresh } = useTill();
  const [open, setOpen] = useState<'form' | 'count' | 'remove'>();
  const list = `/shop/${shop.id}/items`;

  function saved() {
    setOpen(undefined);
    void refresh();
    router.refresh();
  }

  if (open === 'form') {
    return (
      <Page title={words.editItem} back={list}>
        <ItemForm item={item} onSaved={saved} />
        <button
          type="button"
          onClick={() => setOpen(undefined)}
          className="quiet touch mt-2 h-11 max-w-xl rounded-xl text-center text-muted"
        >
          {words.back}
        </button>
      </Page>
    );
  }

  return (
    <Page title={item.name} back={list}>
      <div className="split">
        <div>
          <section className="card rounded-2xl p-4">
            <div className="flex items-center gap-4">
              <ItemTile
                picture={item.picture}
                colour={item.colour}
                photo={photoUrl(shop.id, item.photoId)}
                className="size-24 rounded-2xl"
              />
              <div className="leading-relaxed">
                <p className="big text-[28px] leading-tight">
                  {showPrice(words, item)}
                </p>
                {item.costPaise !== null && (
                  <p className="text-muted">
                    {words.costIs(formatMoney(item.costPaise))}
                  </p>
                )}
                {item.barcode && <p className="text-muted">{item.barcode}</p>}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
              {item.countsStock ? (
                <Left item={item} isBig />
              ) : (
                <span className="text-muted">{words.stockOff}</span>
              )}
              {item.left < 0 && (
                <span className="text-muted">
                  {words.soldMore(showQuantity(-item.left, item.unit))}
                </span>
              )}
            </div>
          </section>

          <div className="mt-3 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => setOpen('form')}
              className={buttonClass}
            >
              {words.editItem}
            </button>
            {item.countsStock && (
              <button
                type="button"
                onClick={() => setOpen('count')}
                className={buttonClass}
              >
                {words.correctStock}
              </button>
            )}
          </div>
        </div>
        <div>
          <h2 className="big mb-2 text-lg max-lg:mt-7">{words.stockChanges}</h2>
          {changes.length === 0 && (
            <p className="text-muted">{words.noChanges}</p>
          )}
          <ul className="rows">
            {changes.map((change) => (
              <li
                key={change.id}
                className="flex items-center justify-between gap-3 px-4 py-2.5"
              >
                <span className="min-w-0 leading-[1.35]">
                  <span className="block font-semibold">
                    {words.changeKinds[change.kind]}
                    {change.billNumber && ` · ${change.billNumber}`}
                  </span>
                  <span className="block text-[13px] text-muted">
                    {showDay(shopDay(new Date(change.at)), language)},{' '}
                    {showTime(change.at, language)}
                    {change.note && ` · ${change.note}`}
                  </span>
                </span>
                <span className="font-semibold">
                  {change.quantity > 0 && '+'}
                  {showQuantity(change.quantity, item.unit)}
                </span>
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={() => setOpen('remove')}
            className="quiet touch mt-6 -ml-3 h-11 rounded-xl px-3 text-muted"
          >
            {words.removeItem}
          </button>
        </div>
      </div>
      {open === 'count' && (
        <CountWindow
          item={item}
          onSaved={saved}
          onClose={() => setOpen(undefined)}
        />
      )}
      {open === 'remove' && (
        <RemoveWindow
          itemId={item.id}
          onRemoved={() => {
            void refresh();
            router.refresh();
            router.push(list);
          }}
          onClose={() => setOpen(undefined)}
        />
      )}
    </Page>
  );
}

function CountWindow({
  item,
  onSaved,
  onClose,
}: {
  item: OwnerItem;
  onSaved: () => void;
  onClose: () => void;
}) {
  const words = useWords();
  const shop = useShop();
  const [id] = useState(() => crypto.randomUUID());
  const [typed, setTyped] = useState('');
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const counted = toQuantity(typed, item.unit);
    if (counted === undefined) return setProblem(words.numberWrong);
    setBusy(true);
    const outcome = await correctStockAction(shop.id, {
      id,
      itemId: item.id,
      counted,
      note,
    }).catch(() => 'notSaved');
    setBusy(false);
    if (outcome !== 'saved') return setProblem(words.notSaved);
    toast(words.saved);
    onSaved();
  }

  return (
    <Modal title={words.correctStock} onClose={onClose}>
      <form onSubmit={submit} noValidate className="grid gap-4">
        <Field
          label={`${words.countedNow} (${words.units[item.unit]})`}
          value={typed}
          onChange={setTyped}
          problem={problem}
          autoFocus
          {...numberInput}
        />
        <Field
          label={words.why}
          value={note}
          onChange={setNote}
          maxLength={120}
        />
        <button
          disabled={busy}
          className="go touch h-12 rounded-xl font-semibold"
        >
          {busy ? <Busy>{words.saving}</Busy> : words.save}
        </button>
      </form>
    </Modal>
  );
}

function RemoveWindow({
  itemId,
  onRemoved,
  onClose,
}: {
  itemId: string;
  onRemoved: () => void;
  onClose: () => void;
}) {
  const words = useWords();
  const shop = useShop();
  const [busy, setBusy] = useState(false);

  async function remove() {
    setBusy(true);
    const outcome = await archiveItemAction(shop.id, itemId).catch(
      () => 'notSaved',
    );
    setBusy(false);
    if (outcome === 'saved') onRemoved();
    else toast(words.notSaved);
  }

  return (
    <Modal title={words.removeSure} onClose={onClose}>
      <p className="mb-5 text-muted">{words.removeText}</p>
      <div className="grid gap-2.5">
        <button
          type="button"
          onClick={remove}
          disabled={busy}
          className={buttonClass}
        >
          {busy ? <Busy>{words.saving}</Busy> : words.removeItem}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="quiet touch h-11 rounded-xl text-center text-muted"
        >
          {words.keepItem}
        </button>
      </div>
    </Modal>
  );
}
