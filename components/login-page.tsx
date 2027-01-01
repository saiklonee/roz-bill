'use client';

import Link from 'next/link';
import { useState } from 'react';
import { login } from '../lib/login';
import { useWords } from '../lib/words';
import shopPhone from '../public/shop-phone.avif';
import shopWide from '../public/shop-wide.avif';
import shop from '../public/shop.webp';
import { GoogleMark } from './brand-mark';
import { Busy } from './busy';
import { Logo } from './logo';

/** The first page: log in, start a shop or try the demo. Google does the first two with one button. */
export function LoginPage({
  ready,
  failed,
  joining,
}: {
  ready: boolean;
  failed: boolean;
  /** Someone who came with a link from the owner, and goes back to it. */
  joining?: { shopName: string; path: string };
}) {
  const words = useWords();
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>(
    failed ? 'failed' : 'idle',
  );

  async function continueWithGoogle() {
    setState('busy');
    // When it works, the browser goes to Google and this page is gone.
    const { error } = await login.signIn
      .social({
        provider: 'google',
        callbackURL: joining?.path ?? '/',
        errorCallbackURL: joining?.path ?? '/',
      })
      .catch(() => ({ error: true }));
    if (error) setState('failed');
  }

  return (
    <main className="relative flex min-h-dvh flex-col bg-panel lg:items-end lg:justify-center lg:p-10">
      {/* Only a decoration, so a screen reader skips it. The tiny blurred one comes with the page itself. */}
      <div
        className="relative h-[38dvh] min-h-44 shrink-0 bg-cover bg-center lg:absolute lg:inset-0 lg:h-auto"
        style={{ backgroundImage: `url(${shop.blurDataURL})` }}
      >
        <picture>
          <source
            media="(max-width: 1023px)"
            srcSet={shopPhone.src}
            type="image/avif"
          />
          <source srcSet={shopWide.src} type="image/avif" />
          {}
          <img
            src={shop.src}
            alt=""
            fetchPriority="high"
            className="absolute inset-0 size-full object-cover object-[50%_30%] lg:object-[42%_50%] xl:object-[30%_50%]"
          />
        </picture>
      </div>
      <div className="relative -mt-6 flex flex-1 flex-col rounded-t-3xl bg-panel px-5 pt-6 pb-[max(20px,env(safe-area-inset-bottom))] lg:mt-0 lg:w-[440px] xl:w-[560px] lg:flex-none lg:rounded-[32px] lg:px-10 lg:py-12 xl:px-14 xl:py-16">
        <div className="mx-auto w-full max-w-[448px] text-center">
          <Logo isBig />
          <h1 className="big mt-8 text-[28px] leading-[1.15] text-balance lg:mt-10 lg:text-4xl">
            {joining ? words.joinTitle(joining.shopName) : words.tagline}
          </h1>
          <p className="mt-3 text-balance text-muted lg:text-base">
            {joining ? words.joinLoginText : words.loginText}
          </p>
          {ready ? (
            <button
              onClick={continueWithGoogle}
              disabled={state === 'busy'}
              className="google touch mt-7 flex min-h-14 w-full items-center justify-center gap-2.5 rounded-xl px-4 text-base font-semibold"
            >
              {state === 'busy' ? (
                <Busy>{words.opening}</Busy>
              ) : (
                <>
                  <GoogleMark />
                  {words.continueWithGoogle}
                </>
              )}
            </button>
          ) : (
            <p className="mt-7 font-semibold">{words.loginNotReady}</p>
          )}
          <p role="alert" className="mt-3 font-semibold empty:hidden">
            {state === 'failed' && words.loginFailed}
          </p>
          {!joining && (
            <Link
              href="/demo"
              prefetch={false}
              className="second touch mt-3 flex min-h-14 items-center justify-center rounded-xl px-4 text-base font-semibold"
            >
              {words.tryDemo}
            </Link>
          )}
          <Link
            href="/privacy"
            className="touch mt-3 flex items-center justify-center text-muted underline"
          >
            {words.privacyTitle}
          </Link>
        </div>
      </div>
    </main>
  );
}
