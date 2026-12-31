'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { startDemo } from '../app/demo/start-demo';
import { useLanguage, useWords } from '../lib/words';
import type { Language } from '../lib/words/language';
import { Busy } from './busy';
import { Front } from './front';

type Problem = 'full' | 'failed' | undefined;
let running: Promise<Problem> | undefined;

/** One at a time: two at the same moment would be two visitors. */
const openDemo = (language: Language) =>
  (running ??= open(language).finally(() => {
    running = undefined;
  }));

async function open(language: Language): Promise<Problem> {
  const shopId = crypto.randomUUID();
  const deviceId = crypto.randomUUID();
  const demo = await startDemo({ shopId, deviceId, language }).catch(
    () => 'failed' as const,
  );
  if (typeof demo === 'string') return demo;
  if (demo.shopId === shopId) {
    // The bills of this phone will need its id. See lib/phone/sync.ts.
    localStorage.setItem(`device:${shopId}:${demo.userId}`, deviceId);
  }
  // Not the router: the pages it kept were made for someone without a shop.
  location.replace(`/shop/${demo.shopId}`);
}

/** Opens the demo shop of this visitor, or makes one. */
export function DemoStart() {
  const words = useWords();
  const language = useLanguage();
  const [problem, setProblem] = useState<Problem>();
  useEffect(() => void openDemo(language).then(setProblem), [language]);

  return (
    <Front title={problem ? words.demoProblemTitle : words.demoTitle}>
      <p className="mt-3 text-muted" role="status">
        {problem === 'full'
          ? words.demoFull
          : problem
            ? words.loginFailed
            : words.demoText}
      </p>
      {problem ? (
        <button
          onClick={() => {
            setProblem(undefined);
            void openDemo(language).then(setProblem);
          }}
          className="go touch mt-6 w-full rounded-xl p-3 font-semibold"
        >
          {words.tryAgain}
        </button>
      ) : (
        <p className="mt-6 font-semibold">
          <Busy>{words.opening}</Busy>
        </p>
      )}
      <Link
        href="/"
        className="quiet touch mt-3 block rounded-xl p-3 text-center font-semibold"
      >
        {words.back}
      </Link>
    </Front>
  );
}
