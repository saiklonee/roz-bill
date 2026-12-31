'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { joinAction } from '../app/join/[token]/join';
import { useWords } from '../lib/words';
import { Busy } from './busy';
import { Field } from './field';
import { Front } from './front';

/** Where the link of the owner ends: join the shop, or hear that the link is over. */
export function JoinPage({
  token,
  shopName,
  person,
}: {
  token: string;
  shopName?: string;
  person?: { name: string; email: string };
}) {
  const words = useWords();
  const [name, setName] = useState(person?.name ?? '');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [isOver, setOver] = useState(!shopName);

  async function join(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) return setProblem(words.yourNameMissing);
    setProblem('');
    setBusy(true);
    const answer = await joinAction({ token, name }).catch(
      () => 'failed' as const,
    );
    if (typeof answer === 'object') {
      return location.replace(`/shop/${answer.shopId}`);
    }
    setBusy(false);
    if (answer === 'linkOver') setOver(true);
    else setProblem(words.notJoined);
  }

  if (isOver) {
    return (
      <Front title={words.linkOverTitle}>
        <p className="mt-3 text-muted">{words.linkOver}</p>
        <Link
          href="/"
          className="raised touch mt-6 block rounded-xl p-3 text-center font-semibold"
        >
          {words.toStart}
        </Link>
      </Front>
    );
  }
  return (
    <Front title={words.joinTitle(shopName!)}>
      <p className="mt-3 text-muted">{words.joinText}</p>
      <form onSubmit={join} noValidate className="mt-6 grid gap-4">
        <Field
          label={words.yourName}
          help={words.loggedInAs(person!.email)}
          value={name}
          onChange={setName}
          problem={problem}
          maxLength={60}
          autoComplete="name"
        />
        <button
          disabled={busy}
          className="go touch rounded-xl p-3 text-center font-semibold"
        >
          {busy ? <Busy>{words.opening}</Busy> : words.join}
        </button>
      </form>
    </Front>
  );
}
