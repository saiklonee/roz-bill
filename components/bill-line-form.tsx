'use client';

import { useId, useState } from 'react';
import type { OwnerItem } from '../lib/item';
import { photoUrl } from '../lib/photo';
import type { LineField } from '../lib/rules/bill-checks';
import { units, type Unit } from '../lib/rules/money';
import { useWords } from '../lib/words';
import { Choices } from './choices';
import { Field, numberInput } from './field';
import { Icon } from './icon';
import { ItemTile } from './item-tile';
import { Modal } from './modal';
import { SearchField } from './search-field';
import { useShop } from './shop-frame';

/** One line of a supplier bill, as the owner corrects it. Numbers stay as they are typed. */
export interface LineForm {
  /** The id of the item when it is new. Made once, so sending twice makes one item. */
  newId: string;
  goesTo: 'item' | 'new' | 'nothing';
  itemId: string;
  nameOnBill: string;
  /** Only for a new item, like the price and the unit. */
  name: string;
  price: string;
  unit: Unit;
  quantity: string;
  cost: string;
  amount: string;
  unsure: LineField[];
}

export function BillLineForm({
  number,
  line,
  unit,
  item,
  items,
  check,
  note,
  onChange,
}: {
  number: number;
  line: LineForm;
  /** The unit that the stock of this item is counted in. */
  unit: Unit;
  item: OwnerItem | undefined;
  items: OwnerItem[];
  check: Set<LineField>;
  /** Why it needs a check. */
  note: string;
  onChange: (changes: Partial<LineForm>) => void;
}) {
  const words = useWords();
  const shop = useShop();
  const id = useId();
  const [isChoosing, setChoosing] = useState(false);
  const isOut = line.goesTo === 'nothing';

  /** A person looked at this field, so the doubt of the model is over. */
  const sure = (field: LineField, changes: Partial<LineForm>) =>
    onChange({
      ...changes,
      unsure: line.unsure.filter((one) => one !== field),
    });

  function choose(to: OwnerItem | 'new' | 'nothing') {
    setChoosing(false);
    if (typeof to === 'string') return sure('name', { goesTo: to });
    const unsure = line.unsure.filter((one) => one !== 'name');
    onChange({
      goesTo: 'item',
      itemId: to.id,
      // "2" can be 2 packets on the paper and 2 kg in the stock.
      unsure: to.unit === unit ? unsure : [...unsure, 'quantity'],
    });
  }

  const numberField = (
    field: 'quantity' | 'cost' | 'amount',
    label: string,
  ) => (
    <label className="block min-w-0">
      <span className="text-[13px] font-[550]">{label}</span>
      <input
        {...numberInput}
        value={line[field]}
        onChange={(event) => sure(field, { [field]: event.target.value })}
        aria-invalid={check.has(field)}
        aria-describedby={`${id}note`}
        className="field mt-1 h-12 w-full rounded-xl px-3 text-base"
      />
    </label>
  );

  const shown =
    line.goesTo === 'item' && item
      ? { name: item.name, picture: item.picture, colour: item.colour }
      : {
          name: isOut ? words.isLeftOut : words.isNewItem,
          picture: 'box' as const,
        };

  return (
    <li
      className="raised rounded-2xl p-3.5"
      aria-label={words.billLine(number)}
    >
      <button
        type="button"
        onClick={() => setChoosing(true)}
        aria-describedby={`${id}note`}
        className="quiet touch -m-1.5 flex w-[calc(100%+12px)] items-center gap-3 rounded-xl p-1.5 text-left"
      >
        <ItemTile
          {...shown}
          photo={
            line.goesTo === 'item' && item
              ? photoUrl(shop.id, item.photoId)
              : undefined
          }
          className="size-11 rounded-[10px]"
        />
        <span className="min-w-0 flex-1 leading-[1.35]">
          <span className="block font-semibold break-words">{shown.name}</span>
          <span className="block text-[13px] break-words text-muted">
            {words.onTheBill(line.nameOnBill)}
          </span>
        </span>
        <span className="shrink-0 font-semibold text-accent">
          {words.changeItem}
        </span>
      </button>

      {!isOut && (
        <>
          {line.goesTo === 'new' && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field
                label={words.itemName}
                value={line.name}
                onChange={(name) => sure('name', { name })}
                maxLength={80}
                autoComplete="off"
              />
              <Field
                {...numberInput}
                label={words.sellingPrice}
                value={line.price}
                onChange={(price) => onChange({ price })}
              />
              <div className="-mt-4 sm:col-span-2">
                <Choices
                  label={words.unit}
                  choices={units.map((one) => ({
                    value: one,
                    name: words.units[one],
                  }))}
                  value={line.unit}
                  onChange={(next) => onChange({ unit: next })}
                />
              </div>
            </div>
          )}
          <div className="mt-3 grid grid-cols-3 gap-2">
            {numberField('quantity', words.units[unit])}
            {numberField('cost', words.costOfOne)}
            {numberField('amount', words.amount)}
          </div>
          {line.goesTo === 'item' && item && !item.countsStock && (
            <p className="mt-2 text-[13px] text-muted">
              {words.stockNotCounted}
            </p>
          )}
        </>
      )}
      <p id={`${id}note`} className="mt-2.5 text-sm font-semibold empty:hidden">
        {!isOut && note}
      </p>
      {isChoosing && (
        <ChooseItem
          nameOnBill={line.nameOnBill}
          items={items}
          onChoose={choose}
          onClose={() => setChoosing(false)}
        />
      )}
    </li>
  );
}

function ChooseItem({
  nameOnBill,
  items,
  onChoose,
  onClose,
}: {
  nameOnBill: string;
  items: OwnerItem[];
  onChoose: (to: OwnerItem | 'new' | 'nothing') => void;
  onClose: () => void;
}) {
  const words = useWords();
  const shop = useShop();
  const [find, setFind] = useState('');
  const typed = find.trim().toLowerCase();
  return (
    <Modal title={words.chooseItem} onClose={onClose}>
      <p className="-mt-3 mb-4 text-muted">{words.onTheBill(nameOnBill)}</p>
      <div className="flex">
        <SearchField value={find} onChange={setFind} />
      </div>
      <ul className="my-3 h-[38dvh] overflow-y-auto">
        {items
          .filter((item) => item.name.toLowerCase().includes(typed))
          .map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onChoose(item)}
                className="quiet flex min-h-14 w-full items-center gap-3 rounded-xl px-2 text-left"
              >
                <ItemTile
                  picture={item.picture}
                  colour={item.colour}
                  photo={photoUrl(shop.id, item.photoId)}
                  className="size-10 rounded-[10px]"
                />
                <span className="min-w-0 flex-1 font-semibold break-words">
                  {item.name}
                </span>
              </button>
            </li>
          ))}
      </ul>
      <div className="grid gap-2">
        <button
          type="button"
          onClick={() => onChoose('new')}
          className="raised flex h-12 items-center justify-center gap-2 rounded-xl font-semibold"
        >
          <Icon name="plus" />
          {words.isNewItem}
        </button>
        <button
          type="button"
          onClick={() => onChoose('nothing')}
          className="quiet h-12 rounded-xl text-center text-muted"
        >
          {words.leaveOut}
        </button>
      </div>
    </Modal>
  );
}
