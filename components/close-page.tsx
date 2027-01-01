'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { closeDayAction } from '../app/shop/[shopId]/actions';
import type { DayView, QuietPhone } from '../lib/day';
import { useTill } from '../lib/phone/till';
import { formatMoney as money, toPaise } from '../lib/rules/money';
import { shopDay as dayOf } from '../lib/rules/shop-day';
import { showQuantity } from '../lib/show-quantity';
import { showDay, showTime } from '../lib/show-time';
import { useLanguage, useWords } from '../lib/words';
import { Counted } from './day-view';
import { Field, numberInput } from './field';
import { Page } from './page';
import { useShop } from './shop-frame';
import { ShutterDown } from './shutter';
import { toast } from './toast';

/** The evening: count the cash first, and only then see what should be there. */
export function ClosePage({
  shopDay,
  phones,
}: {
  shopDay: string;
  /** Phones that were not seen for a while, also this one. */
  phones: QuietPhone[];
}) {
  const words = useWords();
  const language = useLanguage();
  const shop = useShop();
  const { waiting, letter, refresh } = useTill();
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [closed, setClosed] = useState<DayView>();

  // What still waits here belongs to the day, so it goes out first.
  useEffect(() => void refresh(), [refresh]);
  // The ones that the server refused do not go by themselves. They must not keep the shop open.
  const unsent = waiting.filter((operation) => !operation.refused).length;

  async function close() {
    const countedPaise = toPaise(typed);
    if (countedPaise === undefined) return setProblem(words.cashWrong);
    setBusy(true);
    // Without internet this throws.
    const result = await closeDayAction(shop.id, {
      shopDay,
      countedPaise,
    }).catch(() => 'notSaved' as const);
    setBusy(false);
    if (result === 'notSaved') return toast(words.notSaved);
    setClosed(result);
    void refresh();
  }

  if (closed) {
    return (
      <ShutterDown>
        <ClosedDay
          day={closed}
          onAgain={() => {
            setTyped('');
            setProblem('');
            setClosed(undefined);
          }}
        />
      </ShutterDown>
    );
  }

  const seenAt = (phone: QuietPhone) => {
    const time = showTime(phone.seenAt, language);
    const day = dayOf(new Date(phone.seenAt));
    return day === shopDay ? time : `${showDay(day, language)}, ${time}`;
  };
  const quiet = phones.filter((phone) => phone.letter !== letter);
  return (
    <Page title={words.closeShop} back={`/shop/${shop.id}/more`}>
      <div className="card max-w-md rounded-2xl p-4 lg:p-5">
        <p className="mb-4 text-muted">{showDay(shopDay, language, true)}</p>
        {quiet.length > 0 && (
          <div className="outlined mb-5 rounded-xl px-3.5 py-3">
            {quiet.map((phone) => (
              <p key={phone.letter} className="font-semibold">
                {words.phoneQuiet(phone.letter, phone.person, seenAt(phone))}
              </p>
            ))}
            <p className="mt-1 text-muted">{words.phoneQuietText}</p>
          </div>
        )}
        {unsent > 0 ? (
          <div role="status">
            <p>{words.sendFirst(unsent)}</p>
            <button
              type="button"
              onClick={() => void refresh()}
              className="second touch mt-4 rounded-xl px-4 py-3 font-semibold"
            >
              {words.tryAgain}
            </button>
          </div>
        ) : (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void close();
            }}
          >
            <h2 className="big text-xl leading-snug">{words.countTitle}</h2>
            <p className="mt-1.5 mb-4 text-muted">{words.countText}</p>
            <Field
              {...numberInput}
              label={words.cashIn}
              problem={problem}
              value={typed}
              onChange={setTyped}
            />
            <button
              disabled={busy}
              className="go touch mt-5 w-full rounded-xl p-3.5 font-semibold"
            >
              {words.closeShop}
            </button>
          </form>
        )}
      </div>
    </Page>
  );
}

function ClosedDay({ day, onAgain }: { day: DayView; onAgain: () => void }) {
  const words = useWords();
  const language = useLanguage();
  const shop = useShop();
  const paid = [
    [words.cash, day.paidPaise.cash],
    [words.upi, day.paidPaise.upi],
    [words.pages.udhaar, day.paidPaise.udhaar],
  ] as const;
  return (
    <>
      <p role="status" className="text-muted">
        {words.dayClosed}
      </p>
      <h2 className="big text-xl leading-snug">
        {showDay(day.shopDay, language, true)}
      </h2>
      <p className="mt-4 text-muted">{words.sales}</p>
      <p className="big text-4xl leading-tight">{money(day.salesPaise)}</p>
      <p className="mt-1 text-muted">
        {words.billCount(day.billCount)}
        {day.profitPaise !== null && (
          <>
            ,{' '}
            <span className="font-semibold text-ink">
              {words.profit(money(day.profitPaise))}
            </span>
          </>
        )}
      </p>
      {day.withoutCost > 0 && (
        <p className="mt-1 text-[14px] text-muted">
          {words.withoutCost(day.withoutCost)}
        </p>
      )}
      <dl className="mt-3 flex justify-between border-b border-line pb-4">
        {paid.map(([name, paise]) => (
          <div key={name}>
            <dt className="text-[14px] text-muted">{name}</dt>
            <dd className="font-semibold">{money(paise)}</dd>
          </div>
        ))}
      </dl>
      {day.count && <Counted count={day.count} />}
      {day.best.length > 0 && (
        <div className="mt-4 border-t border-line pt-4">
          <h3 className="font-semibold">{words.sellingBest}</h3>
          <ul className="mt-2 flex flex-col gap-1.5">
            {day.best.slice(0, 3).map((item) => (
              <li key={item.id} className="flex justify-between gap-3">
                <span className="min-w-0 break-words">{item.name}</span>
                <span className="shrink-0 text-muted">
                  {words.sold(showQuantity(item.quantity, item.unit))}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-5 grid gap-2.5 font-semibold">
        <Link
          href={`/shop/${shop.id}`}
          className="go touch rounded-xl p-3.5 text-center"
        >
          {words.done}
        </Link>
        <button
          type="button"
          onClick={onAgain}
          className="quiet touch rounded-xl p-3 text-center"
        >
          {words.countAgain}
        </button>
      </div>
    </>
  );
}
