'use client';

import { useState } from 'react';
import type { CashMove } from '../lib/day';
import { useShopDay, useTill } from '../lib/phone/till';
import { formatMoney as money, toPaise } from '../lib/rules/money';
import { shopDay } from '../lib/rules/shop-day';
import { useWords } from '../lib/words';
import { Choices } from './choices';
import { Field, numberInput } from './field';
import { Page } from './page';
import { useShop, WaitingNote } from './shop-frame';
import { toast } from './toast';
import { useFreshPage } from './use-fresh-page';

const kinds = {
  supplier: { reason: 'supplier', direction: 'out' },
  home: { reason: 'home', direction: 'out' },
  change: { reason: 'change', direction: 'in' },
  otherOut: { reason: 'other', direction: 'out' },
  otherIn: { reason: 'other', direction: 'in' },
} as const;
type Kind = keyof typeof kinds;

/** Cash that moves without a bill. Also works without internet. */
export function CashPage({ moves }: { moves: CashMove[] }) {
  const words = useWords();
  const shop = useShop();
  const { save, waiting } = useTill();
  const { today } = useShopDay();
  const [kind, setKind] = useState<Kind>('supplier');
  const [typed, setTyped] = useState('');
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  useFreshPage();

  const names = {
    ...words.cashReasons,
    otherOut: words.otherOut,
    otherIn: words.otherIn,
  };
  const known = new Set(moves.map((move) => move.id));
  const all = [
    ...moves,
    ...waiting.flatMap((operation) =>
      operation.kind === 'cash.move' &&
      !operation.refused &&
      !known.has(operation.content.id) &&
      shopDay(new Date(operation.content.at)) === today
        ? [operation.content]
        : [],
    ),
  ];

  async function add() {
    const amountPaise = toPaise(typed);
    if (!amountPaise) return setProblem(words.cashWrong);
    setBusy(true);
    try {
      await save({
        id: crypto.randomUUID(),
        kind: 'cash.move',
        content: {
          id: crypto.randomUUID(),
          ...kinds[kind],
          note: note.trim() || null,
          amountPaise,
          at: new Date().toISOString(),
        },
      });
      setTyped('');
      setNote('');
      setProblem('');
      toast(words.saved);
    } catch {
      toast(words.notSaved);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page
      title={words.cashInOut}
      back={`/shop/${shop.id}/more`}
      action={<WaitingNote className="lg:hidden" />}
    >
      <form
        className="card max-w-md rounded-2xl p-4 lg:p-5"
        onSubmit={(event) => {
          event.preventDefault();
          void add();
        }}
      >
        <p className="text-muted">{words.cashInOutText}</p>
        <Choices
          label={words.whatFor}
          value={kind}
          onChange={setKind}
          choices={(Object.keys(kinds) as Kind[]).map((value) => ({
            value,
            name: names[value as keyof typeof names],
          }))}
        />
        <div className="mt-5 grid gap-4">
          <Field
            {...numberInput}
            label={words.cashIn}
            problem={problem}
            value={typed}
            onChange={setTyped}
          />
          <Field
            label={words.cashNote}
            maxLength={80}
            autoComplete="off"
            value={note}
            onChange={setNote}
          />
        </div>
        <button
          disabled={busy}
          className="go touch mt-5 w-full rounded-xl p-3.5 font-semibold"
        >
          {words.save}
        </button>
      </form>
      {all.length > 0 && (
        <section className="mt-7 max-w-md">
          <h2 className="big mb-2 text-lg">{words.movedToday}</h2>
          <ul className="rows">
            {all.map((move) => (
              <li
                key={move.id}
                className="flex justify-between gap-3 px-4 py-3"
              >
                <span className="min-w-0 break-words">
                  {words.cashReasons[move.reason]}
                  {move.note && (
                    <span className="block text-muted">{move.note}</span>
                  )}
                </span>
                <span
                  className={`shrink-0 font-semibold ${move.direction === 'in' ? 'text-good' : ''}`}
                >
                  {move.direction === 'in' ? '+' : '−'}{' '}
                  {money(move.amountPaise)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Page>
  );
}
