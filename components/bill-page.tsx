'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { billMessage, type BillToShow } from '../lib/bill-message';
import { PracticeTill, useShopDay, useTill } from '../lib/phone/till';
import type { Customer, PhoneItem } from '../lib/phone/copy';
import { photoUrl } from '../lib/photo';
import { billTotals } from '../lib/rules/bill-totals';
import {
  formatMoney as money,
  fromPaise,
  lineAmount,
  toPaise,
} from '../lib/rules/money';
import { showPrice, showQuantity } from '../lib/show-quantity';
import { useWords } from '../lib/words';
import { Field, numberInput } from './field';
import { Icon } from './icon';
import { GroupChips, useItemGroups } from './item-groups';
import { ItemTile } from './item-tile';
import { Modal } from './modal';
import { Payment, type Paid } from './payment';
import { QuantityWindow } from './quantity-window';
import { QuickItemWindow, type QuickItem } from './quick-item-window';
import { ScanWindow } from './scan-window';
import { SearchField } from './search-field';
import { panelClass, useShop, WaitingNote } from './shop-frame';
import { toast } from './toast';
import { WhatsAppLink } from './whatsapp-link';

/** The item as it was when it was tapped, so a new price does not change a bill that is open. */
interface Line {
  item: PhoneItem;
  quantity: number;
}

type DoneBill = BillToShow & { customer?: Customer };

type Window =
  | { kind: 'quantity'; item: PhoneItem }
  | { kind: 'new'; name: string; barcode: string | null }
  | { kind: 'scan' }
  | { kind: 'closed'; item: PhoneItem }
  | { kind: 'discount' };

/** The practice bill has the sample items, and nothing of it is saved. */
export function PracticeBill() {
  return (
    <PracticeTill>
      <BillPage isPractice />
    </PracticeTill>
  );
}

export function BillPage({ isPractice = false }: { isPractice?: boolean }) {
  const words = useWords();
  const shop = useShop();
  const till = useTill();
  const { state, today } = useShopDay();
  const [lines, setLines] = useState<Line[]>([]);
  const [discount, setDiscount] = useState(0);
  const [isPaying, setPaying] = useState(false);
  const [done, setDone] = useState<DoneBill>();
  const [busy, setBusy] = useState(false);
  const [find, setFind] = useState('');
  const { isIn, ...groups } = useItemGroups(till.items);
  const [open, setOpen] = useState<Window>();
  const sheet = useRef<HTMLDialogElement>(null);
  const isSaving = useRef(false);

  const sold = lines.map(({ item, quantity }) => ({
    unit: item.unit,
    pricePaise: item.pricePaise,
    quantity,
  }));
  const { subtotalPaise } = billTotals(sold);
  const percent =
    shop.person.role === 'owner' ? 100 : (till.shop?.staffDiscountPercent ?? 0);
  const mostDiscount = Math.floor((subtotalPaise * percent) / 100);
  // Taking an item off can make the bill smaller than its discount.
  const totals = billTotals(sold, Math.min(discount, mostDiscount));
  const total = totals.totalPaise;

  // On a closed day it asks once, and once more after the shop was closed for the day.
  const askedKey = `asked:${shop.id}`;
  const asked = `${today} ${state}`;

  const quantityOf = (item: PhoneItem) =>
    done ? 0 : (lines.find((line) => line.item.id === item.id)?.quantity ?? 0);

  function setQuantity(item: PhoneItem, quantity: number) {
    // After "Bill done", the next item starts the next bill.
    const before = done ? [] : lines;
    if (done) startNew();
    const isThere = before.some((line) => line.item.id === item.id);
    const next = isThere
      ? before.map((line) =>
          line.item.id === item.id ? { ...line, quantity } : line,
        )
      : [...before, { item, quantity }];
    setLines(next.filter((line) => line.quantity > 0));
    setPaying(false);
    setOpen(undefined);
  }

  /** One tap adds one piece. For a loose item it asks how much. */
  function tap(item: PhoneItem) {
    if (
      (lines.length === 0 || done) &&
      (state === 'notOpened' || state === 'closed') &&
      localStorage.getItem(askedKey) !== asked
    ) {
      setOpen({ kind: 'closed', item });
    } else put(item);
  }

  function put(item: PhoneItem) {
    if (item.unit === 'piece') setQuantity(item, quantityOf(item) + 1);
    else setOpen({ kind: 'quantity', item });
  }

  function onCode(code: string) {
    const item = till.items.find((one) => one.barcode === code);
    setOpen(undefined);
    if (item) tap(item);
    else setOpen({ kind: 'new', name: '', barcode: code });
  }

  async function addNew(quick: QuickItem) {
    const id = crypto.randomUUID();
    try {
      await till.save({
        id: crypto.randomUUID(),
        kind: 'item.quick_add',
        content: { id, ...quick },
      });
    } catch {
      return toast(words.saveFailed);
    }
    setFind('');
    setOpen(undefined);
    tap({
      id,
      ...quick,
      picture: 'box',
      colour: 'own',
      photoId: null,
      category: null,
      sold: 0,
      isOut: false,
    });
  }

  function startNew() {
    setLines([]);
    setDiscount(0);
    setPaying(false);
    setDone(undefined);
    sheet.current?.close();
  }

  async function pay({ customer, ...paid }: Paid) {
    // A second tap comes before the button is drawn as "busy".
    if (isSaving.current) return;
    isSaving.current = true;
    setBusy(true);
    try {
      const bill = await till.saveBill({
        id: crypto.randomUUID(),
        soldAt: new Date().toISOString(),
        lines: lines.map(({ item, quantity }) => ({
          id: crypto.randomUUID(),
          itemId: item.id,
          name: item.name,
          unit: item.unit,
          pricePaise: item.pricePaise,
          quantity,
        })),
        discountPaise: totals.discountPaise,
        totalPaise: total,
        ...paid,
        customerId: customer?.id ?? null,
      });
      setDone({ ...bill, roundOffPaise: totals.roundOffPaise, customer });
      setPaying(false);
    } catch (error) {
      console.error('bill:', error);
      toast(words.saveFailed);
    } finally {
      isSaving.current = false;
      setBusy(false);
    }
  }

  const typed = find.trim().toLowerCase();
  // Someone who types looks for it in all items.
  const found = till.items.filter((item) =>
    typed
      ? item.name.toLowerCase().includes(typed) || item.barcode === typed
      : isIn(item),
  );

  return (
    <main className={`${panelClass} lg:flex-row lg:gap-6 lg:p-6`}>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between gap-3 px-4 pt-5 pb-3 lg:px-0 lg:pt-0.5 lg:pb-[18px]">
          <h1 className="big text-2xl leading-[1.15] lg:text-[28px]">
            {isPractice ? words.practiceBill : words.newBill}
          </h1>
          <WaitingNote className="lg:hidden" />
        </div>
        {isPractice && (
          <p className="outlined mx-4 mb-3 flex flex-wrap items-center justify-between gap-x-3 rounded-xl px-3.5 pt-2.5 pb-1 lg:mx-0">
            <span className="text-muted">{words.practiceText}</span>
            <Link
              href={`/shop/${shop.id}`}
              className="flex min-h-11 items-center font-semibold text-accent"
            >
              {words.endPractice}
            </Link>
          </p>
        )}
        <div className="flex gap-2 px-4 pb-3 lg:px-0 lg:pb-[14px]">
          <SearchField value={find} onChange={setFind} />
          <button
            type="button"
            onClick={() => setOpen({ kind: 'scan' })}
            className="second flex h-12 items-center gap-[9px] rounded-xl px-4 font-semibold lg:text-[15px]"
          >
            <Icon name="scan" size={20} />
            {words.scan}
          </button>
        </div>

        <GroupChips {...groups} className="-mt-1 mb-1.5 px-4 lg:px-0.5" />
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-1 pb-4 lg:-mx-1 lg:px-1">
          {!till.isReady ? (
            <NotReady />
          ) : till.items.length === 0 ? (
            <div className="max-w-md">
              <p className="text-muted">{words.noItemsYet}</p>
              {shop.person.role === 'owner' && (
                <Link
                  href={`/shop/${shop.id}/items/common`}
                  className="go mt-4 block rounded-xl p-3.5 font-semibold"
                >
                  {words.addItems}
                </Link>
              )}
            </div>
          ) : (
            <ul className="grid grid-cols-2 gap-2.5 min-[420px]:grid-cols-3 lg:grid-cols-[repeat(auto-fill,minmax(158px,1fr))]">
              {found.map((item) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  quantity={quantityOf(item)}
                  onAdd={() => tap(item)}
                />
              ))}
            </ul>
          )}
          {till.isReady && typed && found.length === 0 && (
            <>
              {till.items.length > 0 && (
                <p className="text-muted">{words.noItem}</p>
              )}
              <button
                type="button"
                onClick={() =>
                  setOpen({ kind: 'new', name: find.trim(), barcode: null })
                }
                className="second touch mt-3 rounded-xl px-4 py-3 font-semibold"
              >
                {words.addNamed(find.trim())}
              </button>
            </>
          )}
        </div>

        {lines.length > 0 && !done && (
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
        number={done?.number ?? till.nextNumber}
        count={!isPaying && !done ? lines.length : 0}
        onClose={() => {
          if (done) startNew();
          else setPaying(false);
        }}
      >
        {done ? (
          <Done bill={done} onNew={startNew} />
        ) : lines.length === 0 ? (
          <p className="mt-2.5 text-muted lg:text-[15px]">{words.firstItem}</p>
        ) : isPaying ? (
          <Payment
            total={total}
            busy={busy}
            onPaid={pay}
            onBack={() => setPaying(false)}
          />
        ) : (
          <>
            <ul className="-mx-0.5 min-h-0 flex-1 overflow-y-auto px-0.5">
              {lines.map((line) => (
                <BillLine
                  key={line.item.id}
                  {...line}
                  onChange={(quantity) => setQuantity(line.item, quantity)}
                  onAsk={() => setOpen({ kind: 'quantity', item: line.item })}
                />
              ))}
            </ul>
            <div className="pt-3">
              {totals.discountPaise > 0 && (
                <SumLine
                  name={words.subtotal}
                  amount={money(totals.subtotalPaise)}
                />
              )}
              {mostDiscount > 0 && (
                <button
                  type="button"
                  onClick={() => setOpen({ kind: 'discount' })}
                  className="quiet touch -mx-2 flex min-h-11 w-[calc(100%+1rem)] items-center justify-between rounded-xl px-2 text-accent"
                >
                  {totals.discountPaise > 0 ? (
                    <>
                      <span>{words.discount}</span>
                      <span>{money(-totals.discountPaise)}</span>
                    </>
                  ) : (
                    words.addDiscount
                  )}
                </button>
              )}
              {totals.roundOffPaise !== 0 && (
                <SumLine
                  name={words.roundOff}
                  amount={money(totals.roundOffPaise)}
                />
              )}
              <p className="mt-2 mb-4 flex items-baseline justify-between">
                <span className="text-base text-muted">{words.total}</span>
                <span className="big text-[40px] leading-none lg:text-5xl">
                  {money(total)}
                </span>
              </p>
              <button
                type="button"
                onClick={() => setPaying(true)}
                className="go h-[54px] w-full rounded-[13px] text-base font-semibold"
              >
                {words.takePayment}
              </button>
            </div>
          </>
        )}
      </BillSheet>

      {open?.kind === 'quantity' && (
        <QuantityWindow
          item={open.item}
          quantity={quantityOf(open.item)}
          onChoose={(quantity) => setQuantity(open.item, quantity)}
          onClose={() => setOpen(undefined)}
        />
      )}
      {open?.kind === 'new' && (
        <QuickItemWindow
          name={open.name}
          barcode={open.barcode}
          onSave={addNew}
          onClose={() => setOpen(undefined)}
        />
      )}
      {open?.kind === 'closed' && (
        <ClosedWindow
          isCounted={state === 'closed'}
          onClose={() => setOpen(undefined)}
          onBill={() => {
            localStorage.setItem(askedKey, asked);
            setOpen(undefined);
            put(open.item);
          }}
        />
      )}
      {open?.kind === 'scan' && (
        <ScanWindow onCode={onCode} onClose={() => setOpen(undefined)} />
      )}
      {open?.kind === 'discount' && (
        <DiscountWindow
          discount={totals.discountPaise}
          most={mostDiscount}
          onChoose={(paise) => {
            setDiscount(paise);
            setOpen(undefined);
          }}
          onClose={() => setOpen(undefined)}
        />
      )}
    </main>
  );
}

function SumLine({ name, amount }: { name: string; amount: string }) {
  return (
    <p className="flex justify-between py-1 text-muted">
      <span>{name}</span>
      <span>{amount}</span>
    </p>
  );
}

/** Until this phone has the items of the shop. That needs internet once. */
function NotReady() {
  const words = useWords();
  const { isOffline, refresh } = useTill();
  if (isOffline) {
    return (
      <div className="max-w-md">
        <p role="alert">{words.needsInternet}</p>
        <button
          type="button"
          onClick={() => void refresh()}
          className="second touch mt-4 rounded-xl px-4 py-3 font-semibold"
        >
          {words.tryAgain}
        </button>
      </div>
    );
  }
  return (
    <>
      <p role="status" className="sr-only">
        {words.gettingShop}
      </p>
      <div className="grid grid-cols-2 gap-2.5 min-[420px]:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="skeleton h-36 rounded-[13px]" />
        ))}
      </div>
    </>
  );
}

/** The first item on a day that is not open. */
function ClosedWindow({
  isCounted,
  onClose,
  onBill,
}: {
  /** The shop was closed today, and its cash counted. */
  isCounted: boolean;
  onClose: () => void;
  onBill: () => void;
}) {
  const words = useWords();
  const shop = useShop();
  const button = 'touch rounded-xl p-3.5 text-center font-semibold';
  return (
    <Modal
      title={isCounted ? words.closedToday : words.shopClosed}
      onClose={onClose}
    >
      <div className="grid gap-3">
        {isCounted ? (
          <>
            <p className="text-muted">{words.closedTodayText}</p>
            <button type="button" onClick={onBill} className={`go ${button}`}>
              {words.makeBill}
            </button>
          </>
        ) : (
          <>
            <Link href={`/shop/${shop.id}/open`} className={`go ${button}`}>
              {words.openShop}
            </Link>
            <button
              type="button"
              onClick={onBill}
              className={`second ${button}`}
            >
              {words.onlyBill}
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}

function DiscountWindow({
  discount,
  most,
  onChoose,
  onClose,
}: {
  discount: number;
  most: number;
  onChoose: (paise: number) => void;
  onClose: () => void;
}) {
  const words = useWords();
  const [typed, setTyped] = useState(discount ? fromPaise(discount) : '');
  const [problem, setProblem] = useState('');
  return (
    <Modal title={words.addDiscount} onClose={onClose}>
      <form
        noValidate
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          const paise = typed.trim() ? toPaise(typed) : 0;
          if (paise !== undefined && paise <= most) onChoose(paise);
          else setProblem(words.discountWrong(money(most)));
        }}
      >
        <Field
          label={words.discountIn}
          value={typed}
          onChange={setTyped}
          problem={problem}
          autoFocus
          {...numberInput}
        />
        <button className="go touch h-12 rounded-xl font-semibold">
          {words.addDiscount}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="quiet touch h-11 rounded-xl text-center text-muted"
        >
          {words.close}
        </button>
      </form>
    </Modal>
  );
}

/**
 * On a computer the bill is always open at the right. On a phone it slides over the page
 * as a real window, so the browser keeps the focus inside and Escape closes it.
 */
function BillSheet({
  ref,
  number,
  count,
  onClose,
  children,
}: {
  ref: RefObject<HTMLDialogElement | null>;
  number: string;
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
      onClose={(event) => {
        // A window inside the bill also closes, and React passes that on.
        if (event.target === event.currentTarget) onClose();
      }}
      className="sheet fixed inset-x-0 top-10 bottom-0 m-0 h-auto max-h-none w-full max-w-none flex-col rounded-t-[18px] px-4 pt-[18px] pb-[max(20px,env(safe-area-inset-bottom))] text-ink backdrop:bg-black/40 open:flex lg:card lg:static lg:flex lg:w-80 lg:shrink-0 lg:animate-none lg:rounded-2xl lg:p-[22px]"
    >
      <div className="mb-1.5 flex items-center justify-between">
        <h2 className="big text-[22px]">
          {number ? words.billNumber(number) : words.thisBill}
        </h2>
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
  item: PhoneItem;
  quantity: number;
  onAdd: () => void;
}) {
  const words = useWords();
  const shop = useShop();
  return (
    <li className="flex">
      <button
        type="button"
        onClick={onAdd}
        className={`raised relative flex w-full flex-col items-start gap-2.5 rounded-[13px] p-3 ${quantity ? 'outline-2 outline-accent' : ''}`}
      >
        <ItemTile
          picture={item.picture}
          colour={item.colour}
          photo={photoUrl(shop.id, item.photoId)}
          className="size-14 rounded-[11px] lg:size-[60px]"
        />
        <span className="max-w-full leading-[1.35]">
          <span className="line-clamp-2 break-words">{item.name}</span>
          <span className="mt-0.5 block text-[17px] font-semibold lg:text-[15px]">
            {showPrice(words, item)}
          </span>
          {item.isOut && (
            <span className="block text-[13px] font-semibold text-short">
              {words.soldOut}
            </span>
          )}
        </span>
        {quantity > 0 && (
          <span className="absolute top-2.5 right-2.5 grid h-7 min-w-7 place-items-center overflow-hidden rounded-[9px] bg-[#0e61db] px-2 text-[13px] font-semibold text-white">
            {/* A new key makes a new element, so the number ticks up again. */}
            <span key={quantity} className="tick">
              {showQuantity(quantity, item.unit)}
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
  onChange,
  onAsk,
}: Line & {
  onChange: (quantity: number) => void;
  onAsk: () => void;
}) {
  const words = useWords();
  const shop = useShop();
  const step = item.unit === 'piece' ? 1 : 250;
  const button = 'raised grid size-11 place-items-center rounded-[11px]';
  return (
    <li className="border-b border-line py-[13px]">
      <div className="flex items-center gap-[11px]">
        <ItemTile
          picture={item.picture}
          colour={item.colour}
          photo={photoUrl(shop.id, item.photoId)}
          className="size-11 rounded-[10px]"
        />
        <span className="min-w-0 flex-1 leading-[1.35]">
          <span className="block font-semibold break-words">{item.name}</span>
          <span className="block text-[13px] text-muted">
            {item.unit === 'piece'
              ? words.each(money(item.pricePaise))
              : showPrice(words, item)}
          </span>
        </span>
        <span className="text-base font-semibold">
          {money(lineAmount(item.pricePaise, item.unit, quantity))}
        </span>
      </div>
      <div className="mt-2 ml-[55px] flex items-center gap-1">
        <button
          type="button"
          aria-label={words.lessOf(item.name)}
          onClick={() => onChange(Math.max(quantity - step, 0))}
          className={button}
        >
          <Icon name="minus" />
        </button>
        <button
          type="button"
          aria-label={`${showQuantity(quantity, item.unit)}. ${words.changeQuantity(item.name)}`}
          onClick={onAsk}
          className="quiet h-11 min-w-16 rounded-[11px] px-2 text-center font-semibold"
        >
          {showQuantity(quantity, item.unit)}
        </button>
        <button
          type="button"
          aria-label={words.moreOf(item.name)}
          onClick={() => onChange(quantity + step)}
          className={button}
        >
          <Icon name="plus" />
        </button>
      </div>
    </li>
  );
}

function Done({ bill, onNew }: { bill: DoneBill; onNew: () => void }) {
  const words = useWords();
  const { shop } = useTill();
  const { totalPaise } = bill;
  const text =
    bill.cashPaise === totalPaise
      ? words.paidInCash
      : bill.upiPaise === totalPaise
        ? words.paidByUpi
        : bill.udhaarPaise === totalPaise
          ? words.paidAsUdhaar
          : words.paidInParts;
  return (
    <div className="flex flex-col gap-2.5">
      <span className="grid size-14 place-items-center rounded-2xl bg-[#0e61db] text-white">
        <Icon name="tick" size={28} />
      </span>
      <p role="status" className="sr-only">
        {words.billDone}
      </p>
      <p className="big mt-3.5 text-5xl leading-none">{money(totalPaise)}</p>
      <p className="mb-3.5 text-base text-muted">{text(bill.number)}</p>
      {shop && (
        <WhatsAppLink
          text={billMessage(words, shop, bill)}
          phone={bill.customer?.phone}
          className="h-[54px] text-base"
        >
          {words.sendOnWhatsApp}
        </WhatsAppLink>
      )}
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
