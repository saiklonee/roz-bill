'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { login } from '../lib/login';
import { useWords } from '../lib/words';
import { GoogleMark } from './brand-mark';
import { Busy } from './busy';
import { Logo } from './logo';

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
        errorCallbackURL: joining?.path ?? '/login',
      })
      .catch(() => ({ error: true }));
    if (error) setState('failed');
  }

  return (
    <main className="relative flex min-h-dvh flex-col bg-panel lg:items-end lg:justify-center lg:p-10">
      {/* Only a decoration, so a screen reader skips it. */}
      <div className="relative h-[38dvh] min-h-44 shrink-0 lg:absolute lg:inset-0 lg:h-auto">
        <Image
          src="/shop.webp"
          alt=""
          fill
          priority
          unoptimized
          className="object-cover object-[42%_30%] lg:object-[30%_50%]"
        />
      </div>
      <div className="relative -mt-6 flex flex-1 flex-col rounded-t-3xl bg-panel px-5 pt-6 pb-[max(20px,env(safe-area-inset-bottom))] lg:mt-0 lg:w-[420px] lg:flex-none lg:rounded-3xl lg:p-10">
        <div className="mx-auto w-full max-w-[420px]">
          <Logo />
          <h1 className="big mt-7 text-[28px] leading-[1.15]">
            {joining ? words.joinTitle(joining.shopName) : words.loginTitle}
          </h1>
          <p className="mt-3 text-muted">
            {joining ? words.joinLoginText : words.loginText}
          </p>
          {ready ? (
            <button
              onClick={continueWithGoogle}
              disabled={state === 'busy'}
              className="google touch mt-6 flex min-h-12 w-full items-center justify-center gap-2.5 rounded-xl px-4 font-semibold"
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
            <>
              <p className="mt-6 font-semibold">{words.loginNotReady}</p>
              <Link
                href="/demo"
                className="go touch mt-4 block rounded-xl p-3 font-semibold"
              >
                {words.tryDemo}
              </Link>
            </>
          )}
          <p role="alert" className="mt-3 font-semibold empty:hidden">
            {state === 'failed' && words.loginFailed}
          </p>
          <Link
            href="/privacy"
            className="touch mt-3 flex items-center justify-center text-muted underline"
          >
            {words.privacyTitle}
          </Link>
          <Link
            href="/"
            className="quiet touch mt-3 block rounded-xl p-3 text-center font-semibold"
          >
            {words.back}
          </Link>
        </div>
      </div>
    </main>
  );
}
