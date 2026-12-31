'use client';

import Link from 'next/link';
import type { IconName } from '../lib/icon-shapes';
import { useTill } from '../lib/phone/till';
import { useWords } from '../lib/words';
import { Icon } from './icon';
import { LogOut } from './log-out';
import { Page } from './page';
import { ShutterLink, useShop, WaitingNote } from './shop-frame';
import { ThemeSwitch } from './theme-switch';

export function MorePage() {
  const words = useWords();
  const { id, person } = useShop();
  const { waiting } = useTill();
  const links: { path: string; icon: IconName; name: string }[] = [
    { path: 'more/bills', icon: 'bill', name: words.billsTitle },
    ...(person.role === 'owner'
      ? ([
          { path: 'more/days', icon: 'today', name: words.dayReports },
          { path: 'more/cash', icon: 'cash', name: words.cashInOut },
        ] as const)
      : []),
    {
      path: 'more/settings',
      icon: person.role === 'owner' ? 'settings' : 'person',
      name: person.role === 'owner' ? words.settings : words.you,
    },
    { path: 'bill?practice=1', icon: 'tick', name: words.practiceBill },
  ];
  const rowClass =
    'flex min-h-14 items-center gap-3 border-b border-line py-1.5 last:border-0';
  return (
    <Page title={words.pages.more}>
      <div className="max-w-xl">
        <div className="raised rounded-2xl px-4">
          {links
            // The demo shop has no server that keeps bills or settings.
            .filter((link) => id !== 'demo' || link.path === 'bill?practice=1')
            .map((link) => (
              <Link
                key={link.path}
                href={`/shop/${id}/${link.path}`}
                className={`${rowClass} font-semibold`}
              >
                <Icon name={link.icon} size={20} />
                <span className="flex-1">{link.name}</span>
                {link.path === 'more/bills' && <WaitingNote />}
                <span className="text-muted">
                  <Icon name="right" size={16} />
                </span>
              </Link>
            ))}
          <ShutterLink className={`${rowClass} w-full font-semibold`} />
          <div className={rowClass}>
            <span className="flex-1 font-semibold">{words.theme}</span>
            <ThemeSwitch />
          </div>
        </div>
        {id !== 'demo' && (
          <div className="mt-6">
            <LogOut className="raised" isBlocked={waiting.length > 0} />
          </div>
        )}
      </div>
    </Page>
  );
}
