'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import type { IconName } from '../lib/icon-shapes';
import {
  sampleAmount,
  sampleItems,
  sampleMoney as money,
  type Item,
  type PaidWith,
} from '../lib/sample';
import { useWords } from '../lib/words';
import { Icon } from './icon';
import { ItemTile } from './item-tile';
import { panelClass } from './shop-frame';
import { toast } from './toast';

const billNumber = 'A-149';

/** One tap adds one piece, or 250 g of a loose item. */
const oneTap = (item: Item) => (item.unit === 'piece' ? 1 : 250);

const showQuantity = (item: Item, quantity: number) => {
  if (item.unit === 'piece') return String(quantity);
  const [large, small] = item.unit === 'kg' ? ['kg', 'g'] : ['L', 'ml'];
  return quantity >= 1000
    ? `${quantity / 1000} ${large}`
    : `${quantity} ${small}`;
};

/** Item id to pieces, grams or millilitres, in the order of adding. */
type Quantities = Record<string, number>;
type Step = 'bill' | 'pay' | PaidWith;

export function BillPage() {
  const words = useWords();
  const [quantities, setQuantities] = useState<Quantities>({});
  const [step, setStep] = useState<Step>('bill');
  const [find, setFind] = useState('');
  const sheet = useRef<HTMLDialogElement>(null);

  const isDone = step !== 'bill' && step !== 'pay';
  const lines = Object.entries(quantities).map(([id, quantity]) => {
    const item = sampleItems.find((one) => one.id === id)!;
    return { item, quantity, amount: sampleAmount(item, quantity) };
  });
  const total = lines.reduce((sum, line) => sum + line.amount, 0);

  function change(item: Item, by: 1 | -1) {
    // After "Bill done", tapping an item starts the next bill.
    const before = isDone ? {} : quantities;
    const next = { ...before };
    const quantity = (next[item.id] ?? 0) + by * oneTap(item);
    if (quantity > 0) next[item.id] = quantity;
    else delete next[item.id];
    setQuantities(next);
    if (isDone || Object.keys(next).length === 0) setStep('bill');
  }

  function startNew() {
    setQuantities({});
    setStep('bill');
    sheet.current?.close();
  }

  const found = sampleItems.filter((item) =>
    item.name.toLowerCase().includes(find.trim().toLowerCase()),
  );

  return (
    <main className={`${panelClass} lg:flex-row lg:gap-6 lg:p-6`}>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <h1 className="big px-4 pt-5 pb-3 text-2xl leading-[1.15] lg:px-0 lg:pt-0.5 lg:pb-[18px] lg:text-[28px]">
          {words.newBill}
        </h1>
        <div className="flex gap-2 px-4 pb-3 lg:px-0 lg:pb-[14px]">
          <label className="raised flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-xl px-3.5 text-muted has-focus-visible:outline-2 has-focus-visible:outline-accent">
            <Icon name="search" />
            <input
              type="search"
              value={find}
              onChange={(event) => setFind(event.target.value)}
              aria-label={words.findItem}
              placeholder={words.findItem}
              className="h-11 min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-muted lg:text-[15px]"
            />
          </label>
          <button
            type="button"
            onClick={() => toast(words.notReady)}
            className="raised flex h-12 items-center gap-[9px] rounded-xl px-4 font-semibold lg:text-[15px]"
          >
            <Icon name="scan" size={20} />
            {words.scan}
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-1 pb-4 lg:-mx-1 lg:px-1">
          <ul className="grid grid-cols-2 gap-2.5 min-[420px]:grid-cols-3 lg:grid-cols-[repeat(auto-fill,minmax(158px,1fr))]">
            {found.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                quantity={isDone ? 0 : (quantities[item.id] ?? 0)}
                onAdd={() => change(item, 1)}
              />
            ))}
          </ul>
          {found.length === 0 && <p className="text-muted">{words.noItem}</p>}
        </div>

        {lines.length > 0 && !isDone && (
          <div className="px-4 py-2.5 lg:hidden">
            <button
              type="button"
              onClick={() => sheet.current?.showModal()}
              className="go flex h-14 w-full items-center justify-between rounded-[13px] px-[18px] font-semibold"
            >
              <span>{words.itemCount(lines.length)}</span>
              <span className="text-xl">{money(total)}</span>
            </button>
          </div>
        )}
      </div>

      <BillSheet
        ref={sheet}
        count={step === 'bill' ? lines.length : 0}
        onClose={() => {
          if (isDone) startNew();
          else setStep('bill');
        }}
      >
        {step === 'bill' && lines.length === 0 && (
          <p className="mt-2.5 text-muted lg:text-[15px]">{words.firstItem}</p>
        )}
        {step === 'bill' && lines.length > 0 && (
          <>
            <ul className="-mx-0.5 min-h-0 flex-1 overflow-y-auto px-0.5">
              {lines.map((line) => (
                <BillLine key={line.item.id} {...line} onChange={change} />
              ))}
            </ul>
            <div className="pt-5">
              <p className="mb-4 flex items-baseline justify-between">
                <span className="text-base text-muted">{words.total}</span>
                <span className="big text-[40px] leading-none lg:text-5xl">
                  {money(total)}
                </span>
              </p>
              <button
                type="button"
                onClick={() => setStep('pay')}
                className="go h-[54px] w-full rounded-[13px] text-base font-semibold"
              >
                {words.takePayment}
              </button>
            </div>
          </>
        )}
        {step === 'pay' && (
          <Payment
            total={total}
            onPaid={setStep}
            onBack={() => setStep('bill')}
          />
        )}
        {isDone && <Done total={total} paidWith={step} onNew={startNew} />}
      </BillSheet>
    </main>
  );
}

/**
 * On a computer the bill is always open at the right. On a phone it slides over the page
 * as a real window, so the browser keeps the focus inside and Escape closes it.
 */
function BillSheet({
  ref,
  count,
  onClose,
  children,
}: {
  ref: RefObject<HTMLDialogElement | null>;
  count: number;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const words = useWords();

  // Turning a tablet can make the screen wide. The bill must not stay a window then.
  useEffect(() => {
    const wide = window.matchMedia('(width >= 64rem)');
    const close = () => wide.matches && ref.current?.close();
    wide.addEventListener('change', close);
    return () => wide.removeEventListener('change', close);
  }, [ref]);

  return (
    <dialog
      ref={ref}
      role="region"
      aria-label={words.thisBill}
      onClose={onClose}
      className="sheet fixed inset-x-0 top-10 bottom-0 m-0 h-auto max-h-none w-full max-w-none flex-col rounded-t-[18px] px-4 pt-[18px] pb-[max(20px,env(safe-area-inset-bottom))] text-ink backdrop:bg-black/40 open:flex lg:raised lg:static lg:flex lg:w-80 lg:shrink-0 lg:animate-none lg:rounded-2xl lg:p-[22px]"
    >
      <div className="mb-1.5 flex items-center justify-between">
        <h2 className="big text-[22px]">{words.billNumber(billNumber)}</h2>
        {count > 0 && (
          <span className="text-muted max-lg:hidden">
            {words.itemCount(count)}
          </span>
        )}
        <button
          type="button"
          onClick={() => ref.current?.close()}
          aria-label={words.closeBill}
          className="quiet grid size-11 place-items-center rounded-[11px] text-muted lg:hidden"
        >
          <Icon name="close" size={22} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

function ItemCard({
  item,
  quantity,
  onAdd,
}: {
  item: Item;
  quantity: number;
  onAdd: () => void;
}) {
  const words = useWords();
  const price = money(item.pricePaise);
  return (
    <li className="flex">
      <button
        type="button"
        onClick={onAdd}
        className={`raised relative flex w-full flex-col items-start gap-2.5 rounded-[13px] p-3 ${quantity ? 'outline-2 outline-accent' : ''}`}
      >
        <ItemTile
          picture={item.picture}
          className="size-14 rounded-[11px] lg:size-[60px]"
        />
        <span className="leading-[1.35]">
          <span className="line-clamp-2 font-semibold">{item.name}</span>
          <span className="block text-muted">
            {item.unit === 'kg' ? words.aKg(price) : price}
          </span>
        </span>
        {quantity > 0 && (
          <span className="absolute top-2.5 right-2.5 grid h-7 min-w-7 place-items-center overflow-hidden rounded-[9px] bg-[#0e61db] px-2 text-[13px] font-semibold text-white">
            {/* A new key makes a new element, so the number ticks up again. */}
            <span key={quantity} className="tick">
              {showQuantity(item, quantity)}
            </span>
          </span>
        )}
      </button>
    </li>
  );
}

function BillLine({
  item,
  quantity,
  amount,
  onChange,
}: {
  item: Item;
  quantity: number;
  amount: number;
  onChange: (item: Item, by: 1 | -1) => void;
}) {
  const words = useWords();
  const price = money(item.pricePaise);
  const button = 'raised grid size-11 place-items-center rounded-[11px]';
  return (
    <li className="border-b border-line py-[13px]">
      <div className="flex items-center gap-[11px]">
        <ItemTile picture={item.picture} className="size-11 rounded-[10px]" />
        <span className="min-w-0 flex-1 leading-[1.35]">
          <span className="block font-semibold">{item.name}</span>
          <span className="block text-[13px] text-muted">
            {item.unit === 'kg' ? words.aKg(price) : words.each(price)}
          </span>
        </span>
        <span className="text-base font-semibold">{money(amount)}</span>
      </div>
      <div className="mt-2 ml-[55px] flex items-center gap-1">
        <button
          type="button"
          aria-label={words.lessOf(item.name)}
          onClick={() => onChange(item, -1)}
          className={button}
        >
          <Icon name="minus" />
        </button>
        <span className="min-w-16 text-center font-semibold">
          {showQuantity(item, quantity)}
        </span>
        <button
          type="button"
          aria-label={words.moreOf(item.name)}
          onClick={() => onChange(item, 1)}
          className={button}
        >
          <Icon name="plus" />
        </button>
      </div>
    </li>
  );
}

/** The smallest note that is enough, or full 500s for a large bill. */
const noteFor = (paise: number) =>
  [10000, 20000, 50000].find((note) => note >= paise) ??
  Math.ceil(paise / 50000) * 50000;

function Payment({
  total,
  onPaid,
  onBack,
}: {
  total: number;
  onPaid: (paidWith: PaidWith) => void;
  onBack: () => void;
}) {
  const words = useWords();
  const note = noteFor(total);
  const ways: { key: PaidWith; icon: IconName; name: string; text: string }[] =
    [
      {
        key: 'cash',
        icon: 'cash',
        name: words.cash,
        text: words.giveBack(money(note), money(note - total)),
      },
      { key: 'upi', icon: 'upi', name: words.upi, text: words.showsQr },
      {
        key: 'udhaar',
        icon: 'udhaar',
        name: words.pages.udhaar,
        text: words.chooseCustomer,
      },
    ];
  return (
    <div className="flex flex-col gap-2.5">
      <p className="text-muted">{words.toPay}</p>
      <p className="big mb-2 text-[56px] leading-none">{money(total)}</p>
      {ways.map((way) => (
        <button
          key={way.key}
          type="button"
          onClick={() => onPaid(way.key)}
          className="raised flex min-h-16 w-full items-center gap-3.5 rounded-[13px] px-4 text-base font-semibold"
        >
          <Icon name={way.icon} size={24} />
          <span>
            {way.name}
            <span className="block text-[13px] font-normal text-muted">
              {way.text}
            </span>
          </span>
        </button>
      ))}
      <button
        type="button"
        onClick={onBack}
        className="quiet h-11 rounded-[11px] text-center text-muted"
      >
        {words.backToBill}
      </button>
    </div>
  );
}

function Done({
  total,
  paidWith,
  onNew,
}: {
  total: number;
  paidWith: PaidWith;
  onNew: () => void;
}) {
  const words = useWords();
  const text = {
    cash: words.paidInCash,
    upi: words.paidByUpi,
    udhaar: words.paidAsUdhaar,
  }[paidWith];
  return (
    <div className="flex flex-col gap-2.5">
      <span className="grid size-14 place-items-center rounded-2xl bg-[#0e61db] text-white">
        <Icon name="tick" size={28} />
      </span>
      <p role="status" className="sr-only">
        {words.billDone}
      </p>
      <p className="big mt-3.5 text-5xl leading-none">{money(total)}</p>
      <p className="mb-3.5 text-base text-muted">{text(billNumber)}</p>
      <button
        type="button"
        onClick={() => toast(words.notReady)}
        className="raised h-[54px] rounded-[13px] text-center text-base font-semibold"
      >
        {words.sendOnWhatsApp}
      </button>
      <button
        type="button"
        onClick={onNew}
        className="go h-[54px] rounded-[13px] text-base font-semibold"
      >
        {words.newBill}
      </button>
    </div>
  );
}
