'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useShopDay, useTill } from '../lib/phone/till';
import { toPaise } from '../lib/rules/money';
import { showDay } from '../lib/show-time';
import { useLanguage, useWords } from '../lib/words';
import { Field, numberInput } from './field';
import { useShop } from './shop-frame';
import { ShutterUp } from './shutter';
import { toast } from './toast';

/** The morning: the shutter goes up, and then the cash in the drawer is written down. */
export function OpenShop() {
  const words = useWords();
  const language = useLanguage();
  const router = useRouter();
  const { id, person } = useShop();
  const { save } = useTill();
  const { today, state, notCounted } = useShopDay();
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState('');
  const [isSkipped, setSkipped] = useState(false);
  const [busy, setBusy] = useState(false);

  // Opened, here or on another phone. Today shows its numbers by itself then.
  const isOpened = state === 'open' || state === 'closed';
  const next = `/shop/${id}${person.role === 'owner' ? '' : '/bill'}`;
  useEffect(() => {
    if (isOpened) router.replace(next);
  }, [isOpened, next, router]);

  async function open() {
    const openingPaise = toPaise(typed);
    if (openingPaise === undefined) return setProblem(words.cashWrong);
    setBusy(true);
    try {
      await save({
        id: crypto.randomUUID(),
        kind: 'day.open',
        content: { openingPaise, openedAt: new Date().toISOString() },
      });
    } catch {
      setBusy(false);
      toast(words.notSaved);
    }
  }

  return (
    <ShutterUp
      button={words.openShop}
      sign={
        <>
          <p className="big text-2xl leading-tight">
            {showDay(today, language, true)}
          </p>
          <p className="mt-2 text-muted">{words.slideUp}</p>
        </>
      }
    >
      {notCounted && person.role === 'owner' && !isSkipped ? (
        <>
          <h2 className="big text-xl leading-snug">
            {words.notCounted(showDay(notCounted, language))}
          </h2>
          <p className="mt-2 text-muted">{words.notCountedText}</p>
          <div className="mt-5 grid gap-3 text-center font-semibold">
            <Link
              href={`/shop/${id}/close?day=${notCounted}`}
              className="go touch rounded-xl p-3.5"
            >
              {words.countNow}
            </Link>
            <button
              type="button"
              onClick={() => setSkipped(true)}
              className="raised touch rounded-xl p-3.5 text-center"
            >
              {words.skip}
            </button>
          </div>
        </>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void open();
          }}
        >
          <h2 className="big mb-4 text-xl leading-snug">{words.cashAtStart}</h2>
          <Field
            {...numberInput}
            label={words.cashIn}
            help={words.cashAtStartHelp}
            problem={problem}
            value={typed}
            onChange={setTyped}
          />
          <button
            disabled={busy}
            className="go touch mt-5 w-full rounded-xl p-3.5 font-semibold"
          >
            {words.startDay}
          </button>
        </form>
      )}
    </ShutterUp>
  );
}
