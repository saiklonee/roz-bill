'use client';

import { useState } from 'react';
import { owesText } from '../lib/owes-text';
import type { Customer } from '../lib/phone/copy';
import { useTill } from '../lib/phone/till';
import { formatMoney as money, fromPaise, toPaise } from '../lib/rules/money';
import { useWords } from '../lib/words';
import { Choices } from './choices';
import { Field, numberInput } from './field';
import { Modal } from './modal';
import { toast } from './toast';

/** A customer pays udhaar back. Also works without internet. */
export function ReceiveWindow({
  customer,
  onClose,
}: {
  customer: Customer;
  onClose: () => void;
}) {
  const words = useWords();
  const { save } = useTill();
  const [typed, setTyped] = useState('');
  const [method, setMethod] = useState<'cash' | 'upi'>('cash');
  const [problem, setProblem] = useState('');
  const [isAsking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  const owes = Math.max(customer.owesPaise, 0);
  const amountPaise = toPaise(typed);
  const extra = (amountPaise ?? 0) - owes;

  async function receive() {
    if (!amountPaise) return setProblem(words.cashWrong);
    setProblem('');
    if (extra > 0 && !isAsking) return setAsking(true);
    setBusy(true);
    try {
      await save({
        id: crypto.randomUUID(),
        kind: 'udhaar.receive',
        content: {
          id: crypto.randomUUID(),
          customerId: customer.id,
          amountPaise,
          method,
          at: new Date().toISOString(),
        },
      });
      toast(words.paymentSaved(money(amountPaise)));
      onClose();
    } catch (error) {
      console.error('udhaar:', error);
      setBusy(false);
      toast(words.paymentNotSaved);
    }
  }

  if (isAsking) {
    return (
      <Modal
        title={words.moreThanOwed(money(extra))}
        onClose={() => setAsking(false)}
      >
        <p className="mb-5 text-muted">
          {words.moreThanOwedText(customer.name, money(extra))}
        </p>
        <div className="grid gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => void receive()}
            className="raised touch min-h-12 rounded-xl p-3 text-center font-semibold"
          >
            {words.keepAhead(money(extra))}
          </button>
          <button
            type="button"
            onClick={() => setAsking(false)}
            className="quiet touch h-11 rounded-xl text-center text-muted"
          >
            {words.changeAmount}
          </button>
        </div>
      </Modal>
    );
  }
  return (
    <Modal title={words.receivePayment} onClose={onClose}>
      <p className="-mt-3 mb-4 text-muted">
        {customer.name} {owesText(words, customer.owesPaise)}
      </p>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void receive();
        }}
      >
        <Field
          {...numberInput}
          label={words.cashIn}
          problem={problem}
          value={typed}
          onChange={setTyped}
          autoFocus
        />
        {owes > 0 && (
          <button
            type="button"
            onClick={() => setTyped(fromPaise(owes))}
            className="raised touch mt-2.5 h-11 rounded-xl px-4 font-semibold"
          >
            {words.allOfIt(money(owes))}
          </button>
        )}
        <Choices
          label={words.howPaid}
          value={method}
          onChange={setMethod}
          choices={[
            { value: 'cash', name: words.cash },
            { value: 'upi', name: words.upi },
          ]}
        />
        {method === 'upi' && (
          <p className="mt-3 text-muted">{words.checkUpi}</p>
        )}
        <button
          disabled={busy}
          className="go touch mt-5 w-full rounded-xl p-3.5 font-semibold"
        >
          {words.savePayment}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="quiet touch mt-2 h-11 w-full rounded-xl text-center text-muted"
        >
          {words.close}
        </button>
      </form>
    </Modal>
  );
}
