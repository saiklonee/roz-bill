'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { formatMoney as money } from '../lib/rules/money';
import { sampleToday as today, type PaidWith } from '../lib/sample';
import { showDay, showTime } from '../lib/show-time';
import { useLanguage, useWords } from '../lib/words';
import { Icon } from './icon';
import { ItemTile } from './item-tile';
import { panelClass, ShopSwitcher, useShop, WaitingNote } from './shop-frame';

export function TodayPage() {
  const words = useWords();
  const language = useLanguage();
  const newBill = `/shop/${useShop().id}/bill`;
  const plus = <Icon name="plus" />;

  return (
    <main className={panelClass}>
      <header className="flex items-center gap-2.5 px-4 pt-4 pb-2 lg:hidden">
        <ShopSwitcher plain />
        <WaitingNote />
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pt-2 pb-4 lg:gap-[26px] lg:px-6 lg:pt-[26px] lg:pb-6">
        <p className="outlined rounded-xl px-3.5 py-2.5 text-muted">
          {words.sampleData}
        </p>
        <header className="flex items-center gap-4 px-0.5 lg:px-0">
          <div className="flex-1">
            <h1 className="big hidden text-[28px] leading-[1.15] lg:block">
              {words.pages.today}
            </h1>
            <p className="mt-1.5 hidden text-[15px] text-muted lg:block">
              {showDay(today.shopDay, language, true)}
            </p>
            <h1 className="mt-1 text-muted lg:hidden">
              {words.todayDate(showDay(today.shopDay, language))}
            </h1>
          </div>
          <Link
            href={newBill}
            className="go hidden h-11 items-center gap-[9px] rounded-xl px-[18px] font-semibold lg:flex"
          >
            {plus}
            {words.newBill}
          </Link>
        </header>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:gap-8">
          <div className="flex min-w-0 flex-1 flex-col gap-[30px]">
            <Sales />
            <BestSellers />
            <LatestBills />
          </div>
          <div className="flex flex-col gap-3 lg:w-[300px] lg:shrink-0">
            <Drawer />
            <Udhaar />
            <RunningLow />
          </div>
        </div>
      </div>

      <div className="px-4 py-2.5 lg:hidden">
        <Link
          href={newBill}
          className="go flex h-14 items-center justify-center gap-2.5 rounded-[13px] font-semibold"
        >
          {plus}
          {words.newBill}
        </Link>
      </div>
    </main>
  );
}

// The whole names, because Tailwind has to find them in the text of this file.
const paidColours = {
  cash: 'bg-cash',
  upi: 'bg-upi',
  udhaar: 'bg-owed',
} satisfies Record<PaidWith, string>;

function Sales() {
  const words = useWords();
  const names = {
    cash: words.cash,
    upi: words.upi,
    udhaar: words.pages.udhaar,
  };
  const kinds = ['cash', 'upi', 'udhaar'] as const;
  return (
    <section aria-label={words.sales} className="px-0.5 pb-2.5 lg:p-0">
      <p className="flex flex-col gap-2 text-muted lg:flex-row lg:flex-wrap lg:items-baseline lg:gap-x-3 lg:gap-y-1 lg:text-base">
        <span className="big text-[64px] leading-none text-ink max-[380px]:text-[56px] lg:text-[60px]">
          {money(today.salesPaise)}
        </span>
        <span>
          <span className="lg:hidden">{words.bills(today.billCount)}</span>
          <span className="hidden lg:inline">
            {words.fromBills(today.billCount)}
          </span>{' '}
          <span className="font-semibold text-ink lg:ml-2">
            {words.profit(money(today.profitPaise))}
          </span>
        </span>
      </p>
      <div
        aria-hidden="true"
        className="mt-5 mb-3 flex h-2 gap-[5px] lg:mt-[22px] lg:mb-3.5"
      >
        {kinds.map((kind) => (
          <span
            key={kind}
            style={{ flex: today.paidPaise[kind] }}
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
              {money(today.paidPaise[kind])}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const titleClass = 'text-base font-semibold lg:text-[15px]';

function BestSellers() {
  const words = useWords();
  return (
    <section className="max-lg:hidden">
      <h2 className={`mb-3 ${titleClass}`}>{words.sellingBest}</h2>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-2">
        {today.best.map((item) => (
          <li
            key={item.name}
            className="raised flex min-w-0 items-center gap-[11px] rounded-[13px] p-2.5"
          >
            <ItemTile
              picture={item.picture}
              className="size-12 rounded-[11px]"
            />
            <span className="min-w-0 leading-[1.35]">
              <span className="block font-semibold">{item.name}</span>
              <span className="block text-[13px] text-muted">
                {words.sold(item.sold)}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function LatestBills() {
  const words = useWords();
  const language = useLanguage();
  const names = {
    cash: words.cash,
    upi: words.upi,
    udhaar: words.pages.udhaar,
  };
  const cell = 'border-b border-line py-[11px] text-left font-normal';
  const heads = [
    [words.pages.bill, 'w-[16%]'],
    [words.time, 'w-[19%]'],
    [words.pages.items, 'w-[17%]'],
    [words.paidWith, 'w-[30%]'],
    [words.amount, 'w-[18%] text-right'],
  ] as const;
  return (
    <section className="max-lg:hidden">
      <div className="mb-0.5 flex items-center justify-between">
        <h2 className={titleClass}>{words.latestBills}</h2>
        <Link
          href={`/shop/${useShop().id}/more`}
          className="flex h-11 items-center px-1 font-semibold text-accent"
        >
          {words.seeAll(today.billCount)}
        </Link>
      </div>
      <table className="w-full border-collapse">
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
          {today.latest.map((bill) => (
            <tr key={bill.number} className="last:*:border-0">
              <th scope="row" className={`${cell} font-semibold!`}>
                {bill.number}
              </th>
              <td className={`${cell} text-muted`}>
                {showTime(bill.soldAt, language)}
              </td>
              <td className={`${cell} text-muted`}>{bill.itemCount}</td>
              <td className={cell}>
                {[names[bill.paidWith], bill.customer]
                  .filter(Boolean)
                  .join(', ')}
              </td>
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

function Card({
  title,
  note,
  amount,
  className = '',
  children,
}: {
  title: string;
  /** Under the title, only on a phone. */
  note?: string;
  amount?: string;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <section
      className={`outlined rounded-2xl bg-panel p-4 lg:bg-col lg:p-[18px] ${className}`}
    >
      <div className="flex items-center justify-between gap-3 lg:items-baseline">
        <h2 className={titleClass}>
          {title}
          {note && (
            <span className="block text-[14px] font-normal text-muted lg:hidden">
              {note}
            </span>
          )}
        </h2>
        {amount && (
          <span className="big text-[22px] lg:text-2xl">{amount}</span>
        )}
      </div>
      {children}
    </section>
  );
}

function Drawer() {
  const words = useWords();
  const { drawer, paidPaise } = today;
  const lines: [string, number][] = [
    [words.cashBills, paidPaise.cash],
    [words.udhaarPaidBack, drawer.udhaarPaidPaise],
    ...drawer.moves.map((move): [string, number] => [move.reason, move.paise]),
  ];
  return (
    <Card title={words.drawer} amount={money(drawer.totalPaise)}>
      <dl className="mt-3 hidden flex-col gap-[7px] text-muted lg:flex">
        <div className="flex justify-between">
          <dt>{words.startedWith}</dt>
          <dd>{money(drawer.openingPaise)}</dd>
        </div>
        {lines.map(([name, paise]) => (
          <div key={name} className="flex justify-between">
            <dt>{name}</dt>
            <dd>
              {paise < 0 ? '−' : '+'} {money(Math.abs(paise))}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function RunningLow() {
  const words = useWords();
  return (
    <Card title={words.runningLow}>
      <ul className="mt-3 flex flex-col gap-2.5">
        {today.low.map((item) => (
          <li key={item.name} className="flex items-center gap-[11px]">
            <ItemTile
              picture={item.picture}
              className="size-10 rounded-[10px] lg:size-[38px]"
            />
            <span className="flex-1 lg:font-[550]">{item.name}</span>
            <span className="rounded-[7px] bg-short-bg px-[9px] py-[3px] text-[14px] font-semibold text-short lg:text-[13px]">
              {words.left(item.left)}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Udhaar() {
  const words = useWords();
  const { totalPaise, customerCount, most } = today.udhaar;
  return (
    <Card
      title={words.toCollect}
      note={words.customers(customerCount)}
      amount={money(totalPaise)}
      // On a computer it comes last, on a phone before "Running low".
      className="lg:order-last"
    >
      <dl className="mt-3 hidden flex-col gap-[7px] lg:flex">
        {most.map((customer) => (
          <div key={customer.name} className="flex justify-between">
            <dt>{customer.name}</dt>
            <dd className="font-semibold">{money(customer.paise)}</dd>
          </div>
        ))}
        <div className="text-muted">
          {words.moreCustomers(customerCount - most.length)}
        </div>
      </dl>
    </Card>
  );
}
