'use client';

import { useWords } from '../lib/words';
import { panelClass } from './shop-frame';

/** The outline of a page. It is on the screen at once, until the real page arrives. */
export function PageSkeleton() {
  const words = useWords();
  return (
    <main aria-busy="true" className={panelClass}>
      <p role="status" className="sr-only">
        {words.opening}
      </p>
      <div
        aria-hidden="true"
        className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden px-4 pt-4 lg:px-6 lg:pt-[26px]"
      >
        <div className="skeleton h-9 w-36 shrink-0 rounded-xl" />
        <div className="skeleton h-12 shrink-0 rounded-xl" />
        {Array.from({ length: 7 }, (_, index) => (
          <div key={index} className="skeleton h-16 shrink-0 rounded-xl" />
        ))}
      </div>
    </main>
  );
}
