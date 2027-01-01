'use client';

import { useState, type FormEvent } from 'react';
import { saveItemAction } from '../app/shop/[shopId]/actions';
import { categories } from '../lib/common-items';
import { itemColourNames, itemPictures } from '../lib/item-art';
import {
  barcode as barcodeRule,
  itemName,
  type ItemForm as ItemData,
  type OwnerItem,
} from '../lib/item';
import { photoUrl } from '../lib/photo';
import {
  fromPaise,
  fromQuantity,
  toPaise,
  toQuantity,
  units,
} from '../lib/rules/money';
import { useTill } from '../lib/phone/till';
import { useLanguage, useWords } from '../lib/words';
import { Busy } from './busy';
import { Choices } from './choices';
import { Field, numberInput } from './field';
import { Icon } from './icon';
import { ItemTile } from './item-tile';
import { PhotoPicker } from './photo-picker';
import { ScanWindow } from './scan-window';
import { useShop } from './shop-frame';
import { toast } from './toast';

/** No category can have this name, because names are trimmed. */
const another = '\n';

type Problems = Partial<
  Record<'name' | 'price' | 'cost' | 'stock' | 'lowAt' | 'barcode', string>
>;

/** Adds an item, or changes the one it gets. */
export function ItemForm({
  item,
  code = '',
  onSaved,
}: {
  item?: OwnerItem;
  /** The barcode that was scanned. */
  code?: string;
  onSaved: (next: 'list' | 'scan') => void;
}) {
  const words = useWords();
  const language = useLanguage();
  const shop = useShop();
  const till = useTill();
  const known = [
    ...new Set([
      ...till.items.flatMap((one) => one.category ?? []),
      ...(item?.category ? [item.category] : []),
      ...Object.values(categories).map((one) => one[language]),
    ]),
  ];
  // Made once, so sending the form twice makes one item.
  const [id] = useState(() => item?.id ?? crypto.randomUUID());
  const [form, setForm] = useState<FormState>({
    name: item?.name ?? '',
    price: item ? fromPaise(item.pricePaise) : '',
    unit: item?.unit ?? 'piece',
    cost: item?.costPaise != null ? fromPaise(item.costPaise) : '',
    barcode: item?.barcode ?? code,
    countsStock: item?.countsStock ?? false,
    stock: '',
    lowAt: item?.lowAt != null ? fromQuantity(item.lowAt, item.unit) : '',
    picture: item?.picture ?? 'box',
    colour: item?.colour ?? 'own',
    photoId: item?.photoId ?? null,
    category: item?.category ?? '',
    newCategory: '',
  });
  const [problems, setProblems] = useState<Problems>({});
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [isScanning, setScanning] = useState(false);
  const change = (changes: Partial<FormState>) =>
    setForm((before) => ({ ...before, ...changes }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const button = (event.nativeEvent as SubmitEvent).submitter;
    const next = button?.getAttribute('value') === 'scan' ? 'scan' : 'list';

    const pricePaise = toPaise(form.price);
    const costPaise = form.cost.trim() ? toPaise(form.cost) : null;
    const startStock = form.stock.trim()
      ? toQuantity(form.stock, form.unit)
      : 0;
    const lowAt = form.lowAt.trim() ? toQuantity(form.lowAt, form.unit) : null;
    const barcode = form.barcode.trim() || null;
    const written = form.newCategory.trim();
    // "snacks" goes into "Snacks" when that is there already.
    const category =
      form.category === another
        ? (known.find((one) => one.toLowerCase() === written.toLowerCase()) ??
          written)
        : form.category;
    const found: Problems = {};
    if (!itemName.safeParse(form.name).success)
      found.name = words.itemNameMissing;
    if (pricePaise === undefined) found.price = words.priceWrong;
    if (costPaise === undefined) found.cost = words.priceWrong;
    if (startStock === undefined) found.stock = words.numberWrong;
    if (lowAt === undefined) found.lowAt = words.numberWrong;
    if (barcode && !barcodeRule.safeParse(barcode).success) {
      found.barcode = words.barcodeWrong;
    }
    setProblems(found);
    setProblem('');
    if (
      Object.keys(found).length > 0 ||
      pricePaise === undefined ||
      costPaise === undefined ||
      startStock === undefined ||
      lowAt === undefined
    ) {
      return;
    }

    const data: ItemData = {
      id,
      name: form.name,
      barcode,
      unit: form.unit,
      pricePaise,
      costPaise,
      picture: form.picture,
      colour: form.colour,
      photoId: form.photoId,
      category: category || null,
      countsStock: form.countsStock,
      lowAt: form.countsStock ? lowAt : null,
      startStock: form.countsStock ? startStock : 0,
    };
    setBusy(true);
    const outcome = await saveItemAction(shop.id, data).catch(
      () => 'notSaved' as const,
    );
    setBusy(false);
    if (outcome === 'barcodeTaken') {
      setProblems({ barcode: words.barcodeTaken });
    } else if (outcome === 'notSaved') {
      setProblem(words.notSaved);
    } else {
      toast(words.saved);
      onSaved(next);
    }
  }

  const tile = (
    <ItemTile
      picture={form.picture}
      colour={form.colour}
      photo={photoUrl(shop.id, form.photoId)}
      className="size-11 rounded-[10px]"
    />
  );
  // A problem in the closed part must be seen.
  const hidden =
    problems.cost || problems.stock || problems.lowAt || problems.barcode;
  const partClass = 'card rounded-2xl px-4';
  const summaryClass =
    'flex min-h-14 cursor-pointer items-center justify-between py-1.5 font-semibold';

  return (
    <form onSubmit={submit} noValidate className="grid max-w-xl gap-4">
      <Field
        label={words.itemName}
        value={form.name}
        onChange={(name) => change({ name })}
        problem={problems.name}
        maxLength={80}
        autoFocus={!item}
        autoComplete="off"
      />
      {!item && (
        <Choices
          label={words.unit}
          choices={units.map((unit) => ({
            value: unit,
            name: words.soldAs[unit],
          }))}
          value={form.unit}
          onChange={(unit) => change({ unit })}
        />
      )}
      <Field
        label={
          form.unit === 'piece'
            ? words.price
            : `${words.price} (${words.units[form.unit]})`
        }
        value={form.price}
        onChange={(price) => change({ price })}
        help={form.unit === 'piece' ? undefined : words.looseHelp}
        problem={problems.price}
        {...numberInput}
      />
      <Choices
        label={words.category}
        choices={[
          { value: '', name: words.noCategory },
          ...known.map((one) => ({ value: one, name: one })),
          { value: another, name: words.newCategory },
        ]}
        value={form.category}
        onChange={(category) => change({ category })}
      />
      {form.category === another && (
        <Field
          label={words.categoryName}
          help={words.categoryHelp}
          value={form.newCategory}
          onChange={(newCategory) => change({ newCategory })}
          maxLength={30}
          autoComplete="off"
          autoFocus
        />
      )}

      <details open={!!item || !!code || !!hidden} className={partClass}>
        <summary className={summaryClass}>{words.moreDetails}</summary>
        <div className="grid gap-4 pb-4">
          <Field
            label={words.cost}
            help={words.costHelp}
            value={form.cost}
            onChange={(cost) => change({ cost })}
            problem={problems.cost}
            {...numberInput}
          />
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <Field
                label={words.barcodeLabel}
                value={form.barcode}
                onChange={(barcode) => change({ barcode })}
                problem={problems.barcode}
                autoComplete="off"
              />
            </div>
            <button
              type="button"
              onClick={() => setScanning(true)}
              aria-label={words.scanTitle}
              className="second mt-7 grid size-12 shrink-0 place-items-center rounded-xl"
            >
              <Icon name="scan" size={20} />
            </button>
          </div>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 font-[550]">
            <input
              type="checkbox"
              checked={form.countsStock}
              onChange={(event) =>
                change({ countsStock: event.target.checked })
              }
              className="size-5 accent-[#0e61db]"
            />
            {words.countStock}
          </label>
          {form.countsStock && (
            <>
              {!item && (
                <Field
                  label={`${words.stockNow} (${words.units[form.unit]})`}
                  value={form.stock}
                  onChange={(stock) => change({ stock })}
                  problem={problems.stock}
                  {...numberInput}
                />
              )}
              <Field
                label={`${words.lowAt} (${words.units[form.unit]})`}
                value={form.lowAt}
                onChange={(lowAt) => change({ lowAt })}
                problem={problems.lowAt}
                {...numberInput}
              />
            </>
          )}
        </div>
      </details>

      <details className={partClass}>
        <summary className={summaryClass}>
          {words.picture}
          {tile}
        </summary>
        <div className="pt-2 pb-4">
          <PhotoPicker
            label={words.ownPhoto}
            shopId={shop.id}
            photoId={form.photoId}
            onChange={(photoId) => change({ photoId })}
          />
          {!form.photoId && (
            <>
              <Choices
                label={words.drawing}
                choices={itemPictures.map((picture) => ({
                  value: picture,
                  name: words.pictures[picture],
                  picture: (
                    <ItemTile picture={picture} className="size-7 rounded-md" />
                  ),
                }))}
                value={form.picture}
                onChange={(picture) => change({ picture })}
              />
              <Choices
                label={words.colour}
                choices={itemColourNames.map((colour) => ({
                  value: colour,
                  name: words.colours[colour],
                  picture: (
                    <ItemTile
                      picture={form.picture}
                      colour={colour}
                      className="size-7 rounded-md"
                    />
                  ),
                }))}
                value={form.colour}
                onChange={(colour) => change({ colour })}
              />
            </>
          )}
        </div>
      </details>

      <p role="alert" className="font-semibold empty:hidden">
        {problem}
      </p>
      <div className="grid gap-2.5 sm:grid-cols-2">
        <button
          disabled={busy}
          className="go touch h-[54px] rounded-[13px] text-base font-semibold"
        >
          {busy ? <Busy>{words.saving}</Busy> : words.save}
        </button>
        {!item && (
          <button
            value="scan"
            disabled={busy}
            className="raised touch h-[54px] rounded-[13px] text-center text-base font-semibold"
          >
            {words.saveAndScan}
          </button>
        )}
      </div>
      {isScanning && (
        <ScanWindow
          onCode={(barcode) => {
            change({ barcode });
            setScanning(false);
          }}
          onClose={() => setScanning(false)}
        />
      )}
    </form>
  );
}

type FormState = {
  name: string;
  price: string;
  unit: ItemData['unit'];
  cost: string;
  barcode: string;
  countsStock: boolean;
  stock: string;
  lowAt: string;
  picture: ItemData['picture'];
  colour: ItemData['colour'];
  photoId: string | null;
  /** Nothing, a name, or "another". */
  category: string;
  newCategory: string;
};
