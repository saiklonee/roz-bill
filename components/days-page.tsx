'use client';

import Link from 'next/link';
import type { DayLine, DayView } from '../lib/day';
import { formatMoney as money } from '../lib/rules/money';
import { showDay } from '../lib/show-time';
import { useLanguage, useWords } from '../lib/words';
import {
  BestSellers,
  Card,
  Counted,
  Difference,
  Drawer,
  LatestBills,
  Sales,
} from './day-view';
import { Icon } from './icon';
import { Page } from './page';
import { useShop } from './shop-frame';

/** The days of the shop, the newest first. */
export function DaysPage({ days }: { days: DayLine[] }) {
  const words = useWords();
  const language = useLanguage();
  const more = `/shop/${useShop().id}/more`;
  return (
    <Page title={words.dayReports} back={more}>
      <div className="max-w-xl">
        {days.length === 0 && <p className="text-muted">{words.noDays}</p>}
        <ul>
          {days.map((day) => (
            <li key={day.shopDay}>
              <Link
                href={`${more}/days/${day.shopDay}`}
                className="quiet -mx-2 flex min-h-16 items-center gap-3 rounded-xl border-b border-line px-2 py-2.5"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">
                    {showDay(day.shopDay, language, true)}
                  </span>
                  <span className="mt-0.5 block text-[14px] text-muted">
                    {words.billCount(day.billCount)}
                  </span>
                </span>
                <span className="text-right">
                  <span className="block font-semibold">
                    {money(day.salesPaise)}
                  </span>
                  <span className="mt-0.5 block text-[14px]">
                    {day.count ? (
                      <Difference count={day.count} />
                    ) : (
                      <span className="text-muted">
                        {words.notCountedShort}
                      </span>
                    )}
                  </span>
                </span>
                <span className="text-muted">
                  <Icon name="right" size={16} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Page>
  );
}

/** One day, with the same view as Today. */
export function DayPage({ day }: { day: DayView }) {
  const words = useWords();
  const base = `/shop/${useShop().id}`;
  return (
    <Page
      title={showDay(day.shopDay, useLanguage(), true)}
      back={`${base}/more/days`}
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
        <div className="flex min-w-0 flex-1 flex-col gap-[30px]">
          <Sales day={day} />
          <BestSellers day={day} />
          <LatestBills day={day} />
        </div>
        <div className="flex flex-col gap-3 lg:w-[300px] lg:shrink-0">
          <Card title={day.count ? words.counted : words.notCountedShort}>
            {day.count && <Counted count={day.count} />}
            <Link
              href={`${base}/close?day=${day.shopDay}`}
              className="raised touch mt-4 block rounded-xl p-3 text-center font-semibold"
            >
              {day.count ? words.countAgain : words.countNow}
            </Link>
          </Card>
          <Drawer day={day} />
        </div>
      </div>
    </Page>
  );
}
