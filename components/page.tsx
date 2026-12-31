'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useWords } from '../lib/words';
import { Icon } from './icon';
import { panelClass } from './shop-frame';

/** A page with a title, and a way back when it is not one of the tabs. */
export function Page({
  title,
  back,
  action,
  children,
}: {
  title: string;
  /** The address of the page above this one. */
  back?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const words = useWords();
  return (
    <main className={`${panelClass} overflow-y-auto px-4 pb-5 lg:px-6 lg:pb-6`}>
      <header className="flex min-h-16 items-center gap-2 pt-3 pb-3 lg:pt-5">
        {back && (
          <Link
            href={back}
            aria-label={words.back}
            className="quiet -ml-2 grid size-11 shrink-0 place-items-center rounded-[11px] text-muted"
          >
            <Icon name="back" size={22} />
          </Link>
        )}
        <h1 className="big min-w-0 flex-1 text-2xl leading-[1.15] break-words lg:text-[28px]">
          {title}
        </h1>
        {action}
      </header>
      {children}
    </main>
  );
}
