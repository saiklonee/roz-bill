'use client';

import Link from 'next/link';
import { useState } from 'react';
import { billMessage, whatsAppAddress } from '../lib/bill-message';
import type { Waiting } from '../lib/phone/database';
import { useTill } from '../lib/phone/till';
import { billTotals } from '../lib/rules/bill-totals';
import { formatMoney as money, lineAmount } from '../lib/rules/money';
import { shopDay } from '../lib/rules/shop-day';
import { showQuantity } from '../lib/show-quantity';
import { showDay, showTime } from '../lib/show-time';
import { useLanguage, useWords, type Words } from '../lib/words';
import type { SavedBill } from '../server/bills';
import { Icon } from './icon';
import { Modal } from './modal';
import { Page } from './page';
import { useShop } from './shop-frame';
import { toast } from './toast';
import { useFreshPage } from './use-fresh-page';

type ListedBill = SavedBill & { isWaiting?: boolean };

/** The bills of the server, and before them the ones that are only on this phone. */
export function BillsPage({
  bills,
  isNewest,
  older,
  isOnlyPhone = false,
}: {
  bills: SavedBill[];
  /** The bills on the phone belong only above the newest ones. */
  isNewest: boolean;
  /** The time where the next page starts, if there is one. */
  older?: string;
  /** Without internet: the bills of the server are not here. */
  isOnlyPhone?: boolean;
}) {
  const words = useWords();
  const language = useLanguage();
  const shop = useShop();
  const { waiting, customers, retry } = useTill();
  const [openId, setOpenId] = useState<string>();

  useFreshPage();

  const known = new Set(bills.map((bill) => bill.id));
  const onPhone = waiting.flatMap((operation): ListedBill[] => {
    if (operation.kind !== 'bill.create' || known.has(operation.content.id)) {
      return [];
    }
    const bill = operation.content;
    const customer = customers.find((one) => one.id === bill.customerId);
    return [
      {
        ...bill,
        isWaiting: true,
        cancelled: false,
        shopDay: shopDay(new Date(bill.soldAt)),
        roundOffPaise: billTotals(bill.lines, bill.discountPaise).roundOffPaise,
        customer: customer?.name ?? null,
        customerPhone: customer?.phone ?? null,
        madeBy: shop.person.name,
        lines: bill.lines.map((line) => ({
          ...line,
          amountPaise: lineAmount(line.pricePaise, line.unit, line.quantity),
        })),
      },
    ];
  });
  const cancelling = new Set(
    waiting.flatMap((operation) =>
      operation.kind === 'bill.cancel' && !operation.refused
        ? [operation.content.billId]
        : [],
    ),
  );
  const all: ListedBill[] = [
    ...(isNewest ? onPhone.reverse() : []),
    ...bills,
  ].map((bill) => ({
    ...bill,
    cancelled: bill.cancelled || cancelling.has(bill.id),
  }));
  const refused = waiting.filter((operation) => operation.refused);
  const open = all.find((bill) => bill.id === openId);

  return (
    <Page title={words.billsTitle} back={`/shop/${shop.id}/more`}>
      <div className="max-w-xl">
        {refused.length > 0 && (
          <section className="raised mb-4 rounded-2xl p-4">
            <h2 className="font-semibold">{words.needsLook}</h2>
            <ul>
              {refused.map((operation) => (
                <li
                  key={operation.id}
                  className="flex items-center justify-between gap-3 pt-3"
                >
                  <span>
                    <span className="font-semibold">
                      {nameOf(operation, words)}
                    </span>
                    <span className="block text-muted">
                      {words.refusals[operation.refused!]}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void retry(operation)}
                    className="raised touch h-11 shrink-0 rounded-xl px-3 font-semibold"
                  >
                    {words.tryAgain}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        {waiting.length > refused.length && (
          <p className="mb-3 text-muted">
            {words.waiting(waiting.length - refused.length)}.{' '}
            {words.waitingText}
          </p>
        )}
        {isOnlyPhone ? (
          <p className="mb-3 text-muted">{words.onlyOnPhone}</p>
        ) : (
          all.length === 0 && <p className="text-muted">{words.billsEmpty}</p>
        )}
        <ul>
          {all.map((bill, index) => (
            <li key={bill.id}>
              {bill.shopDay !== all[index - 1]?.shopDay && (
                <h2 className="big pt-4 pb-1 text-lg">
                  {showDay(bill.shopDay, language, true)}
                </h2>
              )}
              <button
                type="button"
                onClick={() => setOpenId(bill.id)}
                className="quiet -mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl border-b border-line px-2 py-2.5"
              >
                <span className="min-w-0 flex-1 leading-[1.35]">
                  <span className="block font-semibold">
                    {bill.number}
                    {bill.customer && ` · ${bill.customer}`}
                  </span>
                  <span className="flex items-center gap-1.5 text-[13px] text-muted">
                    {bill.isWaiting && <Icon name="waiting" size={16} />}
                    {showTime(bill.soldAt, language)} ·{' '}
                    {words.itemCount(bill.lines.length)}
                    {bill.cancelled && ` · ${words.cancelled}`}
                  </span>
                </span>
                <span
                  className={`font-semibold ${bill.cancelled ? 'text-muted line-through' : ''}`}
                >
                  {money(bill.totalPaise)}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {older && (
          <Link
            href={`?before=${encodeURIComponent(older)}`}
            className="raised mt-4 block rounded-xl p-3 text-center font-semibold"
          >
            {words.olderBills}
          </Link>
        )}
      </div>
      {open && <BillWindow bill={open} onClose={() => setOpenId(undefined)} />}
    </Page>
  );
}

/** What was refused, in a word that the person knows. */
function nameOf({ kind, content }: Waiting, words: Words) {
  switch (kind) {
    case 'bill.create':
      return content.number;
    case 'bill.cancel':
      return words.cancelBill;
    case 'day.open':
      return words.openShop;
    case 'cash.move':
      return `${words.cashReasons[content.reason]}, ${money(content.amountPaise)}`;
    case 'udhaar.receive':
      return `${words.receivePayment}, ${money(content.amountPaise)}`;
    case 'customer.phone':
      return content.phone;
    default:
      return content.name;
  }
}

export function BillWindow({
  bill,
  onClose,
}: {
  bill: ListedBill;
  onClose: () => void;
}) {
  const words = useWords();
  const language = useLanguage();
  const { person } = useShop();
  const till = useTill();
  const [isAsking, setAsking] = useState(false);

  async function cancel() {
    try {
      await till.save({
        id: crypto.randomUUID(),
        kind: 'bill.cancel',
        content: { billId: bill.id },
      });
      toast(words.billCancelled);
      onClose();
    } catch {
      toast(words.saveFailed);
    }
  }

  if (isAsking) {
    return (
      <Modal title={words.cancelSure} onClose={() => setAsking(false)}>
        <p className="mb-5 text-muted">{words.cancelText}</p>
        <div className="grid gap-2.5">
          <button
            type="button"
            onClick={() => void cancel()}
            className="raised touch h-12 rounded-xl text-center font-semibold"
          >
            {words.cancelBill}
          </button>
          <button
            type="button"
            onClick={() => setAsking(false)}
            className="quiet touch h-11 rounded-xl text-center text-muted"
          >
            {words.keepBill}
          </button>
        </div>
      </Modal>
    );
  }

  const sums: [string, number][] = [
    [words.discount, -bill.discountPaise],
    [words.roundOff, bill.roundOffPaise],
    [words.cash, bill.cashPaise],
    [words.upi, bill.upiPaise],
    [words.pages.udhaar, bill.udhaarPaise],
  ];
  return (
    <Modal title={words.billNumber(bill.number)} onClose={onClose}>
      <p className="-mt-3 text-muted">
        {showDay(bill.shopDay, language)}, {showTime(bill.soldAt, language)}
        {' · '}
        {words.madeBy(bill.madeBy)}
        {bill.customer && ` · ${bill.customer}`}
      </p>
      {bill.cancelled && (
        <p className="outlined mt-3 rounded-xl px-3.5 py-2 font-semibold">
          {words.cancelled}
        </p>
      )}
      <ul className="my-3">
        {bill.lines.map((line) => (
          <li
            key={line.id}
            className="flex justify-between gap-3 border-b border-line py-2"
          >
            <span className="min-w-0">
              {line.name}
              <span className="text-muted">
                {' × '}
                {showQuantity(line.quantity, line.unit)}
              </span>
            </span>
            <span>{money(line.amountPaise)}</span>
          </li>
        ))}
      </ul>
      <p className="flex items-baseline justify-between">
        <span className="text-muted">{words.total}</span>
        <span className="big text-3xl">{money(bill.totalPaise)}</span>
      </p>
      {sums
        .filter(([, amount]) => amount !== 0)
        .map(([name, amount]) => (
          <p key={name} className="flex justify-between py-0.5 text-muted">
            <span>{name}</span>
            <span>{money(amount)}</span>
          </p>
        ))}
      <div className="mt-5 grid gap-2.5">
        {till.shop && !bill.cancelled && (
          <a
            href={whatsAppAddress(
              billMessage(words, till.shop, bill),
              bill.customerPhone,
            )}
            target="_blank"
            rel="noreferrer"
            className="raised grid h-12 place-items-center rounded-xl font-semibold"
          >
            {words.sendOnWhatsApp}
          </a>
        )}
        {person.role === 'owner' && !bill.cancelled && (
          <button
            type="button"
            onClick={() => setAsking(true)}
            className="quiet touch h-11 rounded-xl text-center text-muted"
          >
            {words.cancelBill}
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className="quiet touch h-11 rounded-xl text-center text-muted"
        >
          {words.close}
        </button>
      </div>
    </Modal>
  );
}
