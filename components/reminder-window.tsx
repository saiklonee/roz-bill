'use client';

import { useState, type FormEvent } from 'react';
import { whatsAppAddress } from '../lib/bill-message';
import { cleanPhone, newShopSchema } from '../lib/new-shop';
import type { Customer } from '../lib/phone/copy';
import { useTill } from '../lib/phone/till';
import { formatMoney } from '../lib/rules/money';
import { useWords } from '../lib/words';
import { Field } from './field';
import { Modal } from './modal';
import { useShop } from './shop-frame';

/** The text to read first. WhatsApp opens with it, and the person sends it there. */
export function ReminderWindow({
  customer,
  onClose,
}: {
  customer: Customer;
  onClose: () => void;
}) {
  const words = useWords();
  const { name } = useShop();
  const { shop, save } = useTill();
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState('');
  const text = [
    words.message.reminder(
      customer.name,
      formatMoney(customer.owesPaise),
      shop?.name ?? name,
    ),
    '',
    words.message.thanks,
    shop?.phone,
  ].join('\n');

  async function addPhone(event: FormEvent) {
    event.preventDefault();
    const phone = cleanPhone(typed);
    if (!newShopSchema.shape.phone.safeParse(phone).success) {
      return setProblem(words.customerPhoneWrong);
    }
    try {
      await save({
        id: crypto.randomUUID(),
        kind: 'customer.phone',
        content: { customerId: customer.id, phone },
      });
    } catch (error) {
      console.error('customer:', error);
      setProblem(words.numberNotSaved);
    }
  }

  return (
    <Modal title={words.sendReminder} onClose={onClose}>
      {customer.phone ? (
        <>
          <p className="outlined rounded-xl p-3.5 break-words whitespace-pre-line">
            {text}
          </p>
          <p className="mt-3 text-muted">
            {words.reminderHelp(customer.phone)}
          </p>
          <a
            href={whatsAppAddress(text, customer.phone)}
            target="_blank"
            rel="noreferrer"
            className="go touch mt-5 block rounded-xl p-3.5 text-center font-semibold"
          >
            {words.openWhatsApp}
          </a>
        </>
      ) : (
        <form onSubmit={addPhone} noValidate>
          <p className="mb-4 text-muted">{words.phoneMissing(customer.name)}</p>
          <Field
            label={words.phoneOf(customer.name)}
            value={typed}
            onChange={setTyped}
            problem={problem}
            type="tel"
            autoComplete="off"
            autoFocus
          />
          <button className="go touch mt-5 w-full rounded-xl p-3.5 font-semibold">
            {words.save}
          </button>
        </form>
      )}
      <button
        type="button"
        onClick={onClose}
        className="quiet touch mt-2 h-11 w-full rounded-xl text-center text-muted"
      >
        {words.close}
      </button>
    </Modal>
  );
}
