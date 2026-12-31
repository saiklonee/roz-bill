'use client';

import { useState, type FormEvent } from 'react';
import type { PhoneItem } from '../lib/phone/copy';
import {
  formatMoney,
  fromQuantity,
  lineAmount,
  toPaise,
  toQuantity,
} from '../lib/rules/money';
import { showPrice, showQuantity } from '../lib/show-quantity';
import { useWords } from '../lib/words';
import { Field, numberInput } from './field';
import { Modal } from './modal';

/** How much of an item. Loose items have quick weights, and "for ₹20". */
export function QuantityWindow({
  item,
  quantity,
  onChoose,
  onClose,
}: {
  item: PhoneItem;
  /** What is on the bill now. */
  quantity: number;
  /** 0 takes it off the bill. */
  onChoose: (quantity: number) => void;
  onClose: () => void;
}) {
  const words = useWords();
  const isLoose = item.unit !== 'piece';
  const [typed, setTyped] = useState(
    quantity ? fromQuantity(quantity, item.unit) : '',
  );
  const [money, setMoney] = useState('');
  const [problem, setProblem] = useState('');

  const paise = toPaise(money);
  const chosen = money.trim()
    ? paise && item.pricePaise
      ? Math.round((paise * 1000) / item.pricePaise)
      : undefined
    : toQuantity(typed, item.unit);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (chosen && chosen <= 100_000_000) onChoose(chosen);
    else setProblem(words.quantityWrong);
  }

  return (
    <Modal title={item.name} onClose={onClose}>
      <p className="-mt-3 mb-4 text-muted">{showPrice(words, item)}</p>
      <form onSubmit={submit} noValidate className="grid gap-4">
        <div className="grid grid-cols-3 gap-2">
          {(isLoose ? [250, 500, 1000] : [6, 12, 24]).map((size) => (
            <button
              key={size}
              type="button"
              onClick={() => onChoose(size)}
              className="raised touch rounded-xl px-1 py-2.5 text-center font-semibold"
            >
              {showQuantity(size, item.unit)}
              <span className="block text-[13px] font-normal text-muted">
                {formatMoney(lineAmount(item.pricePaise, item.unit, size))}
              </span>
            </button>
          ))}
        </div>
        <Field
          label={words.quantityIn[item.unit]}
          value={typed}
          onChange={(value) => {
            setTyped(value);
            setMoney('');
          }}
          problem={problem}
          autoFocus
          {...numberInput}
        />
        {isLoose && (
          <Field
            label={words.forMoney}
            value={money}
            onChange={setMoney}
            help={
              money.trim() && chosen
                ? showQuantity(chosen, item.unit)
                : undefined
            }
            {...numberInput}
          />
        )}
        <button className="go touch h-12 rounded-xl font-semibold">
          {words.putOnBill}
        </button>
        <button
          type="button"
          onClick={() => (quantity ? onChoose(0) : onClose())}
          className="quiet touch h-11 rounded-xl text-center text-muted"
        >
          {quantity ? words.takeOff : words.close}
        </button>
      </form>
    </Modal>
  );
}
