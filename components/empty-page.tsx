'use client';

import type { ReactNode } from 'react';
import { useWords } from '../lib/words';
import { panelClass } from './shop-frame';

/** A page that has only its title for now. */
export function EmptyPage({
  page,
  text,
  children,
}: {
  page: 'items' | 'udhaar' | 'more';
  text: 'itemsEmpty' | 'udhaarEmpty' | 'moreEmpty';
  children?: ReactNode;
}) {
  const words = useWords();
  return (
    <main className={`${panelClass} overflow-y-auto px-4 py-5 lg:px-6 lg:pt-6`}>
      <h1 className="big text-2xl leading-[1.15] lg:text-[28px]">
        {words.pages[page]}
      </h1>
      <p className="mt-3 text-muted">{words[text]}</p>
      {children}
    </main>
  );
}
