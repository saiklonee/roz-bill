'use client';

import Link from 'next/link';
import { useWords } from '../lib/words';

/** The closed shutter of a shop, with the name on the board above it. */
export function Welcome() {
  const words = useWords();
  const button = 'touch block rounded-xl p-3 text-center font-semibold';
  return (
    <main className="flex min-h-dvh flex-col">
      <h1 className="shop-board px-5 pt-[max(28px,env(safe-area-inset-top))] pb-6 text-center text-5xl leading-tight lg:text-7xl">
        RozBill
      </h1>
      <div className="shutter flex grow flex-col justify-end px-4 pt-10 pb-[max(20px,env(safe-area-inset-bottom))] lg:justify-center">
        <div className="floating mx-auto w-full max-w-[380px] rounded-2xl p-5">
          <p className="big text-center text-xl leading-snug">
            {words.tagline}
          </p>
          <div className="mt-5 grid gap-3">
            <Link href="/login" className={`go ${button}`}>
              {words.startMyShop}
            </Link>
            <Link href="/demo" prefetch={false} className={`raised ${button}`}>
              {words.tryDemo}
            </Link>
            <Link href="/login" className={`quiet ${button}`}>
              {words.logIn}
            </Link>
          </div>
          <Link
            href="/privacy"
            className="touch mt-2 flex items-center justify-center text-muted underline"
          >
            {words.privacyTitle}
          </Link>
        </div>
      </div>
    </main>
  );
}
