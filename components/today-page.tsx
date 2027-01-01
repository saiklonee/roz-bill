'use client';

import Link from 'next/link';
import type { DayView, NowView } from '../lib/day';
import { useShopDay } from '../lib/phone/till';
import { showDay } from '../lib/show-time';
import { useLanguage, useWords } from '../lib/words';
import {
  BestSellers,
  Card,
  Counted,
  Drawer,
  LatestBills,
  RunningLow,
  Sales,
  ToCollect,
} from './day-view';
import { Icon } from './icon';
import { OpenShop } from './open-shop';
import { panelClass, ShopSwitcher, useShop, WaitingNote } from './shop-frame';
import { useFreshPage } from './use-fresh-page';

/** The first page of the owner. Before the shop is open, it is the closed shutter. */
export function TodayPage({ day, now }: { day: DayView; now: NowView }) {
  const words = useWords();
  const language = useLanguage();
  const base = `/shop/${useShop().id}`;
  const { state } = useShopDay();
  useFreshPage();

  // The phone knows it first, and the server knows it when another phone opened the shop.
  const isOpened = !!day.openedAt || state === 'open' || state === 'closed';
  if (!isOpened && day.billCount === 0) return <OpenShop />;

  const plus = <Icon name="plus" />;
  return (
    <main className={panelClass}>
      <header className="flex items-center gap-2.5 px-4 pt-4 pb-2 lg:hidden">
        <ShopSwitcher plain />
        <WaitingNote />
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pt-2 pb-4 lg:gap-[26px] lg:px-6 lg:pt-[26px] lg:pb-6">
        {!isOpened && (
          <p className="outlined flex flex-wrap items-center justify-between gap-x-3 rounded-xl px-3.5 py-1">
            <span className="py-1.5 text-muted">{words.billsButClosed}</span>
            <Link
              href={`${base}/open`}
              className="flex min-h-11 items-center font-semibold text-accent"
            >
              {words.openShop}
            </Link>
          </p>
        )}
        <header className="flex items-center gap-4 px-0.5 lg:px-0">
          <div className="flex-1">
            <h1 className="big hidden text-[28px] leading-[1.15] lg:block">
              {words.pages.today}
            </h1>
            <p className="mt-1.5 hidden text-[15px] text-muted lg:block">
              {showDay(day.shopDay, language, true)}
            </p>
            <h1 className="mt-1 text-muted lg:hidden">
              {words.todayDate(showDay(day.shopDay, language))}
            </h1>
          </div>
          <Link
            href={`${base}/bill`}
            className="go hidden h-11 items-center gap-[9px] rounded-xl px-[18px] font-semibold lg:flex"
          >
            {plus}
            {words.newBill}
          </Link>
        </header>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:gap-8">
          <div className="flex min-w-0 flex-1 flex-col gap-6">
            <Sales day={day} />
            <div className="hidden lg:contents">
              <BestSellers day={day} />
              <LatestBills day={day} />
            </div>
          </div>
          <div className="flex flex-col gap-3 lg:w-[300px] lg:shrink-0">
            {day.count && (
              <Card title={words.dayClosed}>
                <Counted count={day.count} />
              </Card>
            )}
            <Drawer day={day} folds />
            <ToCollect udhaar={now.udhaar} />
            <RunningLow low={now.low} />
            <div className="lg:hidden">
              <LatestBills day={day} />
            </div>
          </div>
        </div>
      </div>

      <div className="px-4 py-2.5 lg:hidden">
        <Link
          href={`${base}/bill`}
          className="go flex h-14 items-center justify-center gap-2.5 rounded-[13px] font-semibold"
        >
          {plus}
          {words.newBill}
        </Link>
      </div>
    </main>
  );
}
