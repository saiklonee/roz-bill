'use client';

import { useState, type FormEvent } from 'react';
import { reportProblemAction } from '../app/shop/[shopId]/actions';
import { pageWithoutIds } from '../lib/problem-report';
import { useWords } from '../lib/words';
import { Busy } from './busy';
import { Modal } from './modal';
import { pageBeforeMore, useShop } from './shop-frame';
import { toast } from './toast';

/** Tells the person who builds RozBill what went wrong. */
export function ProblemWindow({ onClose }: { onClose: () => void }) {
  const words = useWords();
  const { id } = useShop();
  const [message, setMessage] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!message.trim()) return setProblem(words.problemMissing);
    setProblem('');
    setBusy(true);
    const outcome = await reportProblemAction(id, {
      message,
      page: pageWithoutIds(pageBeforeMore()),
      version: process.env.NEXT_PUBLIC_VERSION,
    }).catch(() => 'notSaved' as const);
    setBusy(false);
    if (outcome !== 'saved') return setProblem(words.problemNotSent);
    toast(words.problemSent);
    onClose();
  }

  return (
    <Modal title={words.somethingWrong} onClose={onClose}>
      <form onSubmit={send} noValidate className="grid gap-4">
        <label className="block">
          <span className="font-[550]">{words.problemQuestion}</span>
          <textarea
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            maxLength={500}
            rows={4}
            autoFocus
            aria-invalid={!!problem}
            aria-describedby="problem-help problem-problem"
            className="field mt-2 w-full rounded-xl p-3.5 text-base"
          />
        </label>
        <p id="problem-help" className="text-muted">
          {words.problemHelp}
        </p>
        <p
          id="problem-problem"
          role="alert"
          className="font-semibold empty:hidden"
        >
          {problem}
        </p>
        <button
          disabled={busy}
          className="go touch rounded-xl p-3 text-center font-semibold"
        >
          {busy ? <Busy>{words.sending}</Busy> : words.send}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="quiet touch rounded-xl p-3 text-center font-semibold"
        >
          {words.close}
        </button>
      </form>
    </Modal>
  );
}
