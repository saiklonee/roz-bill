'use client';

import { useState } from 'react';
import { getBillAction } from '../app/shop/[shopId]/actions';
import type { Waiting } from '../lib/phone/database';
import { useTill } from '../lib/phone/till';
import { formatMoney as money } from '../lib/rules/money';
import { shopDay } from '../lib/rules/shop-day';
import { showDay, showTime } from '../lib/show-time';
import { useLanguage, useWords, type Words } from '../lib/words';
import type { SavedBill } from '../server/bills';
import type { UdhaarChange } from '../server/udhaar';
import { BillWindow } from './bills-page';
import { Icon } from './icon';
import { Page } from './page';
import { ReceiveWindow } from './receive-window';
import { ReminderWindow } from './reminder-window';
import { useShop, WaitingNote } from './shop-frame';
import { toast } from './toast';
import { useFreshPage } from './use-fresh-page';

type ListedChange = UdhaarChange & { isWaiting?: boolean };

/** What waits on this phone, as the server will write it later. */
function changeOf(
  { id, kind, content, refused }: Waiting,
  customerId: string,
): ListedChange[] {
  if (refused) return [];
  const empty = { billId: null, billNumber: null, paymentId: null };
  if (kind === 'udhaar.receive' && content.customerId === customerId) {
    return [
      {
        ...empty,
        id,
        kind: 'paid',
        amountPaise: -content.amountPaise,
        at: content.at,
        paymentId: content.id,
        method: content.method,
        isWaiting: true,
      },
    ];
  }
  if (
    kind === 'bill.create' &&
    content.customerId === customerId &&
    content.udhaarPaise > 0
  ) {
    return [
      {
        ...empty,
        id,
        kind: 'given',
        amountPaise: content.udhaarPaise,
        at: content.soldAt,
        billId: content.id,
        billNumber: content.number,
        method: null,
        isWaiting: true,
      },
    ];
  }
  return [];
}

function nameOf(change: UdhaarChange, words: Words) {
  if (change.kind === 'paid') {
    return change.method === 'upi' ? words.paidBackUpi : words.paidBackCash;
  }
  const bill = words.billNumber(change.billNumber ?? '');
  return change.kind === 'given' ? bill : `${bill}, ${words.cancelled}`;
}

/** One customer: the balance, and every change that it is the sum of. */
export function CustomerPage({
  customerId,
  changes,
  isOnlyPhone = false,
}: {
  customerId: string;
  changes: UdhaarChange[];
  /** Without internet: the changes of the server are not here. */
  isOnlyPhone?: boolean;
}) {
  const words = useWords();
  const language = useLanguage();
  const shop = useShop();
  const { customers, waiting, isReady } = useTill();
  const [open, setOpen] = useState<'receive' | 'remind' | SavedBill>();
  useFreshPage();

  const customer = customers.find((one) => one.id === customerId);
  const back = `/shop/${shop.id}/udhaar`;
  if (!customer) {
    return (
      <Page title={words.pages.udhaar} back={back}>
        <p className="text-muted">
          {isReady ? words.noCustomer : words.gettingShop}
        </p>
      </Page>
    );
  }

  const known = new Set(
    changes.flatMap((change) => [change.billId, change.paymentId]),
  );
  const all: ListedChange[] = [
    ...waiting
      .flatMap((operation) => changeOf(operation, customerId))
      .filter((change) => !known.has(change.paymentId ?? change.billId))
      .reverse(),
    ...changes,
  ];

  async function openBill(billId: string) {
    const bill = await getBillAction(shop.id, billId).catch(() => undefined);
    if (bill) setOpen(bill);
    else toast(words.billNotLoaded);
  }

  const { owesPaise } = customer;
  return (
    <Page
      title={customer.name}
      back={back}
      action={<WaitingNote className="lg:hidden" />}
    >
      <div className="split">
        <div>
          <section className="lead rounded-2xl p-5">
            <h2 className="text-muted">
              {owesPaise < 0 ? words.paidAhead : words.stillOwes}
            </h2>
            <p className="big text-[40px] leading-tight lg:text-5xl">
              {owesPaise < 0
                ? words.inAdvance(money(-owesPaise))
                : money(owesPaise)}
            </p>
            <p className="mt-1 text-muted">{customer.phone ?? words.noPhone}</p>
          </section>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setOpen('receive')}
              className="go touch rounded-xl p-3.5 font-semibold"
            >
              {words.receivePayment}
            </button>
            {owesPaise > 0 && (
              <button
                type="button"
                onClick={() => setOpen('remind')}
                className="second touch rounded-xl p-3.5 text-center font-semibold"
              >
                {words.sendReminder}
              </button>
            )}
          </div>
        </div>
        <div>
          <h2 className="big mb-2 text-lg max-lg:mt-7">{words.allChanges}</h2>
          {isOnlyPhone && (
            <p className="py-2 text-muted">{words.changesOnlyOnPhone}</p>
          )}
          {!isOnlyPhone && all.length === 0 && (
            <p className="py-2 text-muted">{words.noChanges}</p>
          )}
          <ul className="rows">
            {all.map((change) => {
              const { billId, isWaiting, amountPaise } = change;
              const text = (
                <>
                  <span className="min-w-0 flex-1 leading-[1.35]">
                    <span className="block font-semibold">
                      {nameOf(change, words)}
                    </span>
                    <span className="flex items-center gap-1.5 text-[13px] text-muted">
                      {isWaiting && <Icon name="waiting" size={16} />}
                      {showDay(shopDay(new Date(change.at)), language)},{' '}
                      {showTime(change.at, language)}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 font-semibold ${amountPaise < 0 ? 'text-good' : ''}`}
                  >
                    {amountPaise > 0 ? '+' : '−'} {money(Math.abs(amountPaise))}
                  </span>
                </>
              );
              const row = 'flex min-h-14 w-full items-center gap-3 px-4 py-2.5';
              return (
                <li key={change.id}>
                  {billId && !isWaiting ? (
                    <button
                      type="button"
                      onClick={() => void openBill(billId)}
                      className={`quiet ${row}`}
                    >
                      {text}
                    </button>
                  ) : (
                    <div className={row}>{text}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      {open === 'receive' && (
        <ReceiveWindow customer={customer} onClose={() => setOpen(undefined)} />
      )}
      {open === 'remind' && (
        <ReminderWindow
          customer={customer}
          onClose={() => setOpen(undefined)}
        />
      )}
      {typeof open === 'object' && (
        <BillWindow bill={open} onClose={() => setOpen(undefined)} />
      )}
    </Page>
  );
}
