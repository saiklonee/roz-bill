'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { IconName } from '../lib/icon-shapes';
import { useTill } from '../lib/phone/till';
import { useWords } from '../lib/words';
import { Icon } from './icon';
import { LogOut } from './log-out';
import { Page } from './page';
import { ProblemWindow } from './problem-window';
import { ShutterLink, useShop, WaitingNote } from './shop-frame';
import { ThemeSwitch } from './theme-switch';

export function MorePage() {
  const words = useWords();
  const { id, person, isDemo } = useShop();
  const { waiting } = useTill();
  const [hasProblem, setHasProblem] = useState(false);
  const links: { path: string; icon: IconName; name: string }[] = [
    { path: 'more/bills', icon: 'bill', name: words.billsTitle },
    ...(person.role === 'owner'
      ? ([
          { path: 'more/days', icon: 'today', name: words.dayReports },
          { path: 'more/cash', icon: 'cash', name: words.cashInOut },
          { path: 'more/staff', icon: 'person', name: words.staff },
        ] as const)
      : []),
    {
      path: 'more/settings',
      icon: person.role === 'owner' ? 'settings' : 'person',
      name: person.role === 'owner' ? words.settings : words.you,
    },
    { path: 'bill?practice=1', icon: 'tick', name: words.practiceBill },
  ];
  // First what was sold and the cash, then the shop itself.
  const money = person.role === 'owner' ? 3 : 1;
  const rowClass =
    'flex min-h-14 items-center gap-3 border-b border-line py-1.5 last:border-0';
  return (
    <Page title={words.pages.more}>
      <div className="grid max-w-xl items-start gap-3 lg:max-w-none lg:grid-cols-2 lg:gap-5">
        {[links.slice(0, money), links.slice(money)].map((part, index) => (
          <div key={index} className="card rounded-2xl px-4">
            {part.map((link) => (
              <Link
                key={link.path}
                href={`/shop/${id}/${link.path}`}
                className={`${rowClass} font-semibold`}
              >
                <IconBox name={link.icon} />
                <span className="flex-1">{link.name}</span>
                {link.path === 'more/bills' && <WaitingNote />}
                <span className="text-muted">
                  <Icon name="right" size={16} />
                </span>
              </Link>
            ))}
          </div>
        ))}
        <div className="card rounded-2xl px-4">
          <ShutterLink className={`${rowClass} w-full font-semibold`} />
          <button
            onClick={() => setHasProblem(true)}
            className={`${rowClass} w-full text-left font-semibold`}
          >
            <Icon name="message" size={20} />
            <span className="flex-1">{words.somethingWrong}</span>
          </button>
          <div className={rowClass}>
            <span className="flex-1 font-semibold">{words.theme}</span>
            <ThemeSwitch />
          </div>
        </div>
        {isDemo ? (
          <section className="card rounded-2xl p-4">
            <h2 className="big text-lg">{words.demoNoteTitle}</h2>
            <p className="mt-1 text-muted">{words.demoNote}</p>
            <Link
              href="/login"
              className="go touch mt-4 block rounded-xl p-3 text-center font-semibold"
            >
              {words.startMyShop}
            </Link>
          </section>
        ) : (
          <div>
            <LogOut className="leave" isBlocked={waiting.length > 0} />
          </div>
        )}
      </div>
      {hasProblem && <ProblemWindow onClose={() => setHasProblem(false)} />}
    </Page>
  );
}

function IconBox({ name }: { name: IconName }) {
  return (
    <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-accent-bg text-accent">
      <Icon name={name} size={20} />
    </span>
  );
}
