'use client';

import { useState, type FormEvent } from 'react';
import { itemName } from '../lib/item';
import { toPaise, units, type Unit } from '../lib/rules/money';
import { useWords } from '../lib/words';
import { Choices } from './choices';
import { Field, numberInput } from './field';
import { Modal } from './modal';

export interface QuickItem {
  name: string;
  barcode: string | null;
  unit: Unit;
  pricePaise: number;
}

/** A new item in the middle of a bill: only the name and the price. */
export function QuickItemWindow({
  name: firstName,
  barcode,
  onSave,
  onClose,
}: {
  name: string;
  barcode: string | null;
  onSave: (item: QuickItem) => void;
  onClose: () => void;
}) {
  const words = useWords();
  const [name, setName] = useState(firstName);
  const [price, setPrice] = useState('');
  const [unit, setUnit] = useState<Unit>('piece');
  const [problems, setProblems] = useState({ name: '', price: '' });

  function submit(event: FormEvent) {
    event.preventDefault();
    const clean = itemName.safeParse(name);
    const pricePaise = toPaise(price);
    if (clean.success && pricePaise !== undefined) {
      return onSave({ name: clean.data, barcode, unit, pricePaise });
    }
    setProblems({
      name: clean.success ? '' : words.itemNameMissing,
      price: pricePaise === undefined ? words.priceWrong : '',
    });
  }

  return (
    <Modal title={words.newItemTitle} onClose={onClose}>
      {barcode && (
        <p className="-mt-3 mb-4 text-muted">{words.newItemText(barcode)}</p>
      )}
      <form onSubmit={submit} noValidate className="grid gap-4">
        <Field
          label={words.itemName}
          value={name}
          onChange={setName}
          problem={problems.name}
          maxLength={80}
          autoFocus={!firstName}
          autoComplete="off"
        />
        <Field
          label={words.price}
          value={price}
          onChange={setPrice}
          problem={problems.price}
          autoFocus={!!firstName}
          {...numberInput}
        />
        <Choices
          label={words.unit}
          choices={units.map((one) => ({
            value: one,
            name: words.soldAs[one],
          }))}
          value={unit}
          onChange={setUnit}
        />
        <button className="go touch h-12 rounded-xl font-semibold">
          {words.addAndPut}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="quiet touch h-11 rounded-xl text-center text-muted"
        >
          {words.close}
        </button>
      </form>
    </Modal>
  );
}
