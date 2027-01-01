'use client';

import Link from 'next/link';
import { useState } from 'react';
import { login } from '../lib/login';
import { useWords } from '../lib/words';
import { GoogleMark } from './brand-mark';
import { Busy } from './busy';
import { Front } from './front';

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
    <Front
      title={joining ? words.joinTitle(joining.shopName) : words.loginTitle}
    >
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
    </Front>
  );
}
