'use client';

import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import type { CashCount, DayView, LatestBill, NowView, Paid } from '../lib/day';
import { photoUrl } from '../lib/photo';
import { formatMoney as money } from '../lib/rules/money';
import { showQuantity } from '../lib/show-quantity';
import { showTime } from '../lib/show-time';
import { useLanguage, useWords, type Words } from '../lib/words';
import { Icon } from './icon';
import { ItemTile } from './item-tile';
import { useShop } from './shop-frame';

// The parts of a shop day. Today, the day reports and "Close shop" are made of them.

const kinds = ['cash', 'upi', 'udhaar'] as const;

// The whole names, because Tailwind has to find them in the text of this file.
const paidColours = {
  cash: 'bg-cash',
  upi: 'bg-upi',
  udhaar: 'bg-owed',
} satisfies Record<keyof Paid, string>;

const paidNames = (words: Words): Record<keyof Paid, string> => ({
  cash: words.cash,
  upi: words.upi,
  udhaar: words.pages.udhaar,
});

export function Sales({ day }: { day: DayView }) {
  const words = useWords();
  const names = paidNames(words);
  return (
    <section aria-label={words.sales} className="lead rounded-2xl p-5 lg:p-6">
      <p className="flex flex-col gap-2 text-muted lg:flex-row lg:flex-wrap lg:items-baseline lg:gap-x-3 lg:gap-y-1 lg:text-base">
        <span className="big text-[52px] leading-none text-ink lg:text-[56px]">
          {money(day.salesPaise)}
        </span>
        <span>
          {day.billCount === 0
            ? words.noBillsToday
            : words.billCount(day.billCount)}
          {day.profitPaise !== null && (
            <>
              ,{' '}
              <span className="font-semibold text-ink">
                {words.profit(money(day.profitPaise))}
              </span>
            </>
          )}
        </span>
      </p>
      {day.withoutCost > 0 && (
        <p className="mt-2 text-[14px] text-muted">
          {words.withoutCost(day.withoutCost)}
        </p>
      )}
      <div
        aria-hidden="true"
        className="mt-5 mb-3 flex h-2 gap-[5px] rounded-[4px] lg:mt-[22px] lg:mb-3.5"
      >
        {/* Without a sale the bar is there, but empty. */}
        {day.salesPaise === 0 && (
          <span className="flex-1 rounded-[4px] bg-line" />
        )}
        {kinds.map((kind) => (
          <span
            key={kind}
            style={{ flex: day.paidPaise[kind] }}
            className={`rounded-[4px] ${paidColours[kind]}`}
          />
        ))}
      </div>
      <dl className="flex lg:flex-wrap lg:gap-x-7 lg:gap-y-2">
        {kinds.map((kind) => (
          <div
            key={kind}
            className="flex-1 text-[14px] lg:flex lg:flex-none lg:gap-2"
          >
            <dt className="flex items-center gap-2 text-muted">
              <span className={`size-2.5 rounded-[3px] ${paidColours[kind]}`} />
              {names[kind]}
            </dt>
            <dd className="mt-0.5 text-base font-semibold lg:mt-0 lg:text-[14px]">
              {money(day.paidPaise[kind])}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const titleClass = 'text-base font-semibold lg:text-[15px]';

export function BestSellers({ day }: { day: DayView }) {
  const words = useWords();
  const shop = useShop();
  if (day.best.length === 0) return null;
  return (
    <section>
      <h2 className={`mb-3 ${titleClass}`}>{words.sellingBest}</h2>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-2">
        {day.best.map((item) => (
          <li
            key={item.id}
            className="card flex min-w-0 items-center gap-[11px] rounded-[13px] p-2.5"
          >
            <ItemTile
              picture={item.picture}
              colour={item.colour}
              photo={photoUrl(shop.id, item.photoId)}
              className="size-12 rounded-[11px]"
            />
            <span className="min-w-0 leading-[1.35]">
              <span className="block font-semibold">{item.name}</span>
              <span className="block text-[13px] text-muted">
                {words.sold(showQuantity(item.quantity, item.unit))}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function LatestBills({
  day,
  isPast = false,
}: {
  day: DayView;
  /** The bills are further down than the first page of all bills. */
  isPast?: boolean;
}) {
  const words = useWords();
  const language = useLanguage();
  const shop = useShop();
  const names = paidNames(words);
  if (day.latest.length === 0) return null;
  const billPath = ({ id, soldAt }: LatestBill) => {
    const search = new URLSearchParams({ open: id });
    if (isPast) {
      // The page shows what was sold before this moment.
      const after = new Date(Date.parse(soldAt) + 1000);
      search.set('before', after.toISOString());
    }
    return `/shop/${shop.id}/more/bills?${search}`;
  };
  const paidWith = (bill: LatestBill) =>
    [
      ...kinds
        .filter((kind) => bill.paidPaise[kind] > 0)
        .map((kind) => names[kind]),
      bill.customer,
    ]
      .filter(Boolean)
      .join(', ');
  const cell = 'border-b border-line py-[11px] text-left font-normal';
  const heads = [
    [words.pages.bill, 'w-[16%]'],
    [words.time, 'w-[19%]'],
    [words.pages.items, 'w-[17%]'],
    [words.paidWith, 'w-[30%]'],
    [words.amount, 'w-[18%] text-right'],
  ] as const;
  return (
    <section className="card rounded-2xl p-4 pb-2 lg:px-[18px]">
      <div className="mb-0.5 flex items-center justify-between">
        <h2 className={titleClass}>{words.latestBills}</h2>
        <Link
          href={`/shop/${shop.id}/more/bills`}
          className="flex h-11 items-center px-1 font-semibold text-accent"
        >
          {words.seeAll(day.billCount)}
        </Link>
      </div>
      <ul className="lg:hidden">
        {day.latest.slice(0, 3).map((bill) => (
          <li key={bill.id} className="border-t border-line">
            <Link
              href={billPath(bill)}
              className="flex min-h-[56px] items-center gap-3 py-1.5"
            >
              <span className="min-w-0 flex-1 leading-[1.35]">
                <span className="block font-semibold">{bill.number}</span>
                <span className="block text-[14px] text-muted">
                  {showTime(bill.soldAt, language)} · {paidWith(bill)}
                </span>
              </span>
              <span className="font-semibold">{money(bill.totalPaise)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <table className="w-full border-collapse max-lg:hidden">
        <thead className="text-[13px] text-muted">
          <tr>
            {heads.map(([name, width]) => (
              <th key={name} scope="col" className={`${cell} ${width}`}>
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {day.latest.map((bill) => (
            <tr key={bill.id} className="last:*:border-0">
              <th scope="row" className={`${cell} font-semibold!`}>
                <Link
                  href={billPath(bill)}
                  className="text-accent hover:underline"
                >
                  {bill.number}
                </Link>
              </th>
              <td className={`${cell} text-muted`}>
                {showTime(bill.soldAt, language)}
              </td>
              <td className={`${cell} text-muted`}>{bill.itemCount}</td>
              <td className={cell}>{paidWith(bill)}</td>
              <td className={`${cell} text-right! font-semibold!`}>
                {money(bill.totalPaise)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function Card({
  title,
  href,
  note,
  amount,
  className = '',
  children,
}: {
  title: string;
  /** The page with all of it. */
  href?: string;
  /** Under the title, only on a phone. */
  note?: string;
  amount?: string;
  className?: string;
  children?: ReactNode;
}) {
  const headClass = 'flex items-center justify-between gap-3 lg:items-baseline';
  const head = (
    <>
      <h2 className={titleClass}>
        <span className="flex items-center gap-1">
          {title}
          {href && (
            <span className="text-muted">
              <Icon name="right" size={14} />
            </span>
          )}
        </span>
        {note && (
          <span className="block text-[14px] font-normal text-muted lg:hidden">
            {note}
          </span>
        )}
      </h2>
      {amount && <span className="big text-[22px] lg:text-2xl">{amount}</span>}
    </>
  );
  return (
    <section className={`card rounded-2xl p-4 lg:p-[18px] ${className}`}>
      {href ? (
        <Link href={href} className={`${headClass} -my-2 min-h-11 py-2`}>
          {head}
        </Link>
      ) : (
        <div className={headClass}>{head}</div>
      )}
      {children}
    </section>
  );
}

/** What should be in the drawer, and how it came about. */
export function Drawer({
  day,
  folds = false,
}: {
  day: DayView;
  /** On a phone only the sum is there, until someone asks how it came about. */
  folds?: boolean;
}) {
  const words = useWords();
  const [isOpen, setOpen] = useState(!folds);
  const { drawer } = day;
  const lines: { key: string; name: string; paise: number }[] = [
    { key: 'bills', name: words.cashBills, paise: drawer.billsPaise },
    { key: 'udhaar', name: words.udhaarPaidBack, paise: drawer.udhaarPaise },
    { key: 'back', name: words.givenBack, paise: -drawer.refundsPaise },
    ...drawer.moves.map((move) => ({
      key: move.id,
      name: [words.cashReasons[move.reason], move.note]
        .filter(Boolean)
        .join(', '),
      paise: move.direction === 'in' ? move.amountPaise : -move.amountPaise,
    })),
  ];
  return (
    <Card title={words.drawer} amount={money(drawer.expectedPaise)}>
      {folds && (
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => setOpen(!isOpen)}
          className="-mb-2.5 flex min-h-11 items-center gap-1.5 text-[14px] font-semibold text-accent lg:hidden"
        >
          {words.showDrawer}
          <span
            className={`transition-transform motion-reduce:transition-none ${isOpen ? '-rotate-90' : 'rotate-90'}`}
          >
            <Icon name="right" size={14} />
          </span>
        </button>
      )}
      <dl
        className={`mt-3 flex flex-col gap-[7px] text-muted ${isOpen ? '' : 'max-lg:hidden'}`}
      >
        <div className="flex justify-between gap-3">
          <dt>{words.startedWith}</dt>
          <dd>{money(drawer.openingPaise)}</dd>
        </div>
        {lines
          .filter((line) => line.paise !== 0)
          .map(({ key, name, paise }) => (
            <div key={key} className="flex justify-between gap-3">
              <dt className="min-w-0 break-words">{name}</dt>
              <dd className="shrink-0">
                {paise < 0 ? '−' : '+'} {money(Math.abs(paise))}
              </dd>
            </div>
          ))}
      </dl>
    </Card>
  );
}

/** "₹50 short" is orange. "₹20 extra" is not. */
export function Difference({ count }: { count: CashCount }) {
  const words = useWords();
  const paise = count.countedPaise - count.expectedPaise;
  if (paise < 0) {
    return (
      <span className="rounded-[7px] bg-short-bg px-[9px] py-[3px] font-semibold text-short">
        {words.short(money(-paise))}
      </span>
    );
  }
  return (
    <span className={paise === 0 ? 'text-good' : 'font-semibold'}>
      {paise === 0 ? words.exactly : words.extra(money(paise))}
    </span>
  );
}

/** What was counted, next to what should have been there. */
export function Counted({ count }: { count: CashCount }) {
  const words = useWords();
  return (
    <>
      <dl className="mt-3 flex flex-col gap-[7px]">
        <div className="flex justify-between">
          <dt className="text-muted">{words.counted}</dt>
          <dd className="font-semibold">{money(count.countedPaise)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">{words.expected}</dt>
          <dd className="font-semibold">{money(count.expectedPaise)}</dd>
        </div>
      </dl>
      <p className="mt-3">
        <Difference count={count} />
      </p>
      {count.lateBills > 0 && (
        <p className="mt-3 text-muted">
          <span className="block font-semibold text-ink">
            {words.lateBills(count.lateBills)}
          </span>
          {words.lateBillsText}
        </p>
      )}
    </>
  );
}

export function RunningLow({ low }: Pick<NowView, 'low'>) {
  const words = useWords();
  const shop = useShop();
  if (low.length === 0) return null;
  return (
    <Card title={words.runningLow} href={`/shop/${shop.id}/items?low`}>
      <ul className="mt-1.5 flex flex-col">
        {low.map((item) => (
          <li key={item.id}>
            <Link
              href={`/shop/${shop.id}/items/${item.id}`}
              className="flex min-h-[52px] items-center gap-[11px] py-1"
            >
              <ItemTile
                picture={item.picture}
                colour={item.colour}
                photo={photoUrl(shop.id, item.photoId)}
                className="size-10 rounded-[10px] lg:size-[38px]"
              />
              <span className="min-w-0 flex-1 lg:font-[550]">
                {item.name}
                {item.left < 0 && (
                  <span className="block text-[14px] font-semibold text-short lg:text-[13px]">
                    {words.soldMore(showQuantity(-item.left, item.unit))}
                  </span>
                )}
              </span>
              {item.left >= 0 && (
                <span className="rounded-[7px] bg-short-bg px-[9px] py-[3px] text-[14px] font-semibold text-short lg:text-[13px]">
                  {words.stockLeft(showQuantity(item.left, item.unit))}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function ToCollect({ udhaar }: Pick<NowView, 'udhaar'>) {
  const words = useWords();
  const shop = useShop();
  const { totalPaise, customerCount, most } = udhaar;
  if (customerCount === 0) return null;
  const others = customerCount - most.length;
  return (
    <Card
      title={words.toCollect}
      href={`/shop/${shop.id}/udhaar`}
      note={words.customers(customerCount)}
      amount={money(totalPaise)}
      // On a computer it comes last, on a phone before "Running low".
      className="lg:order-last"
    >
      <dl className="mt-3 hidden flex-col gap-[7px] lg:flex">
        {most.map((customer) => (
          <div key={customer.id} className="flex justify-between">
            <dt className="min-w-0 break-words">
              <Link
                href={`/shop/${shop.id}/udhaar/${customer.id}`}
                className="hover:underline"
              >
                {customer.name}
              </Link>
            </dt>
            <dd className="font-semibold">{money(customer.paise)}</dd>
          </div>
        ))}
        {others > 0 && (
          <div className="text-muted">{words.moreCustomers(others)}</div>
        )}
      </dl>
    </Card>
  );
}
