'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { confirmBillAction } from '../app/shop/[shopId]/actions';
import { itemName, type OwnerItem } from '../lib/item';
import { useTill } from '../lib/phone/till';
import {
  fieldsToCheck,
  isSame,
  type LineField,
  type ReadLine,
} from '../lib/rules/bill-checks';
import {
  formatMoney,
  lineAmount,
  toPaise,
  toQuantity,
  type Unit,
} from '../lib/rules/money';
import type { BillToCheck, ConfirmedBill } from '../lib/supplier-bill';
import { useWords } from '../lib/words';
import { BillLineForm, type LineForm } from './bill-line-form';
import { Busy } from './busy';
import { Field, numberInput } from './field';
import { Page } from './page';
import { useShop } from './shop-frame';
import { toast } from './toast';

/** The numbers in what was typed. Something that is no number is missing. */
const numbersOf = (line: LineForm, unit: Unit): ReadLine => ({
  unit,
  quantity: toQuantity(line.quantity, unit),
  costPaise: toPaise(line.cost),
  amountPaise: toPaise(line.amount),
  unsure: line.unsure,
});

/** The owner looks at what the model read, corrects it, and only then it goes into the stock. */
export function CheckBillPage({
  bill,
  items,
}: {
  bill: BillToCheck;
  items: OwnerItem[];
}) {
  const words = useWords();
  const router = useRouter();
  const { refresh } = useTill();
  const shop = useShop();
  const list = `/shop/${shop.id}/items`;
  const [supplier, setSupplier] = useState(bill.reading.supplier ?? '');
  const [number, setNumber] = useState(bill.reading.number ?? '');
  const [total, setTotal] = useState(bill.reading.total ?? '');
  const [lines, setLines] = useState(() =>
    bill.reading.lines.map((line, index) =>
      startLine(line, bill.matches[index]),
    ),
  );
  const [isAgain, setAgain] = useState(bill.seenBefore);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  const itemOf = new Map(items.map((item) => [item.id, item]));
  const unitOf = (line: LineForm) =>
    (line.goesTo === 'item' && itemOf.get(line.itemId)?.unit) || line.unit;
  const numbers = lines.map((line) => numbersOf(line, unitOf(line)));
  const check = fieldsToCheck(numbers, toPaise(total));
  const sum = numbers.reduce((all, line) => all + (line.amountPaise ?? 0), 0);
  const left = check.lines.filter(
    (fields, index) => fields.size && lines[index]!.goesTo !== 'nothing',
  ).length;

  const change = (index: number, changes: Partial<LineForm>) =>
    setLines((all) =>
      all.map((line, i) => (i === index ? { ...line, ...changes } : line)),
    );

  async function submit(event: FormEvent) {
    event.preventDefault();
    const adding: ConfirmedBill['lines'] = [];
    for (const [index, line] of lines.entries()) {
      if (line.goesTo === 'nothing') continue;
      const { quantity, costPaise, unit } = numbers[index]!;
      const pricePaise = toPaise(line.price);
      const name = itemName.safeParse(line.name);
      const isNew = line.goesTo === 'new';
      if (
        !quantity ||
        costPaise === undefined ||
        (isNew && (!name.success || pricePaise === undefined))
      ) {
        return setProblem(words.lineNotReady(index + 1));
      }
      adding.push({
        nameOnBill: line.nameOnBill.slice(0, 200),
        itemId: isNew ? line.newId : line.itemId,
        newItem: isNew
          ? { name: name.data!, unit, pricePaise: pricePaise! }
          : null,
        quantity,
        costPaise,
      });
    }
    if (!adding.length) return setProblem(words.noLines);
    setProblem('');
    setBusy(true);
    const outcome = await confirmBillAction(shop.id, {
      id: bill.id,
      supplier,
      number,
      isAgain,
      lines: adding,
    }).catch(() => 'notSaved' as const);
    if (outcome === 'saved') {
      toast(words.addedToStock);
      void refresh();
      router.refresh();
      return router.push(list);
    }
    setBusy(false);
    if (outcome === 'seenBefore') setAgain(true);
    else setProblem(words.notSaved);
  }

  if (bill.isConfirmed) {
    return (
      <Page title={words.checkBill} back={list}>
        <p>{words.alreadyAdded}</p>
        <Link
          href={list}
          className="go mt-5 flex h-12 w-fit items-center rounded-xl px-5 font-semibold"
        >
          {words.pages.items}
        </Link>
      </Page>
    );
  }

  return (
    <Page title={words.checkBill} back={`${list}/photo`}>
      <form onSubmit={submit} noValidate className="max-w-2xl">
        <p className="text-muted">{words.nothingAdded}</p>
        {left > 0 && (
          <p className="mt-1 font-semibold">{words.toCheck(left)}</p>
        )}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field
            label={words.supplier}
            value={supplier}
            onChange={setSupplier}
            maxLength={80}
            autoComplete="off"
          />
          <Field
            label={words.supplierNumber}
            value={number}
            onChange={setNumber}
            maxLength={40}
            autoComplete="off"
          />
        </div>
        <ol className="mt-5 grid gap-3">
          {lines.map((line, index) => (
            <BillLineForm
              key={line.newId}
              number={index + 1}
              line={line}
              unit={unitOf(line)}
              item={itemOf.get(line.itemId)}
              items={items}
              check={check.lines[index]!}
              note={noteOf(numbers[index]!, check.lines[index]!)}
              onChange={(changes) => change(index, changes)}
            />
          ))}
        </ol>
        <div className="mt-5 max-w-xs">
          <Field
            {...numberInput}
            label={words.totalOnBill}
            value={total}
            onChange={setTotal}
            help={check.total ? words.checkTotal(formatMoney(sum)) : ''}
          />
        </div>
        <p role="alert" className="mt-4 font-semibold empty:hidden">
          {problem || (isAgain && words.seenBefore)}
        </p>
        <button
          disabled={busy}
          className="go mt-4 h-[54px] w-full rounded-xl px-5 font-semibold sm:w-auto sm:min-w-56"
        >
          {busy ? (
            <Busy>{words.saving}</Busy>
          ) : isAgain ? (
            words.addAnyway
          ) : (
            words.addToStock
          )}
        </button>
      </form>
    </Page>
  );

  function noteOf(line: ReadLine, fields: Set<LineField>) {
    if (!fields.size) return '';
    const { quantity, costPaise, amountPaise, unit } = line;
    if (quantity && costPaise !== undefined && amountPaise !== undefined) {
      const makes = lineAmount(costPaise, unit, quantity);
      if (!isSame(makes, amountPaise)) {
        return words.checkSum(formatMoney(makes), formatMoney(amountPaise));
      }
    }
    return fields.has('name') ? words.checkItem : words.pleaseCheck;
  }
}

function startLine(
  line: BillToCheck['reading']['lines'][0],
  match: BillToCheck['matches'][0],
): LineForm {
  return {
    newId: crypto.randomUUID(),
    goesTo: match ? 'item' : 'new',
    itemId: match?.itemId ?? '',
    nameOnBill: line.name,
    name: line.name.slice(0, 80),
    price: '',
    unit: line.unit,
    quantity: line.quantity ?? '',
    cost: line.cost ?? '',
    amount: line.amount ?? '',
    unsure: match?.isGuess ? [...line.unsure, 'name'] : line.unsure,
  };
}
