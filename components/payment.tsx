'use client';

import { useEffect, useState, type FormEvent } from 'react';
import type { IconName } from '../lib/icon-shapes';
import type { Customer } from '../lib/phone/copy';
import { useTill } from '../lib/phone/till';
import { cleanPhone, newShopSchema } from '../lib/new-shop';
import { formatMoney as money, toPaise } from '../lib/rules/money';
import { qrCode, upiAddress } from '../lib/upi-code';
import { useWords } from '../lib/words';
import { Field, numberInput } from './field';
import { Icon } from './icon';

/** How the total is split. The three together are the total. */
export interface Paid {
  cashPaise: number;
  upiPaise: number;
  udhaarPaise: number;
  customer?: Customer;
}

type Way = 'cash' | 'upi' | 'udhaar' | 'parts';

const mainClass =
  'go touch h-[54px] w-full rounded-[13px] text-base font-semibold';

/** From "Take payment" until the money is there. */
export function Payment({
  total,
  busy,
  onPaid,
  onBack,
}: {
  total: number;
  busy: boolean;
  onPaid: (paid: Paid) => void;
  onBack: () => void;
}) {
  const words = useWords();
  const [way, setWay] = useState<Way>();
  const pay = (paid: Partial<Paid>) =>
    onPaid({ cashPaise: 0, upiPaise: 0, udhaarPaise: 0, ...paid });

  const ways: { key: Way; icon: IconName; name: string; text: string }[] = [
    { key: 'cash', icon: 'cash', name: words.cash, text: words.countsChange },
    { key: 'upi', icon: 'upi', name: words.upi, text: words.showsQr },
    {
      key: 'udhaar',
      icon: 'udhaar',
      name: words.pages.udhaar,
      text: words.chooseCustomer,
    },
    {
      key: 'parts',
      icon: 'plus',
      name: words.payInParts,
      text: words.partsText,
    },
  ];

  return (
    <div className="-mx-1 flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-1 pb-1">
      <p className="text-muted">{words.toPay}</p>
      <p className="big mb-2 text-[56px] leading-none">{money(total)}</p>
      {!way &&
        ways.map((one) => (
          <button
            key={one.key}
            type="button"
            onClick={() => setWay(one.key)}
            className="raised flex min-h-16 w-full items-center gap-3.5 rounded-[13px] px-4 py-2 text-base font-semibold"
          >
            <Icon name={one.icon} size={24} />
            <span>
              {one.name}
              <span className="block text-[13px] font-normal text-muted">
                {one.text}
              </span>
            </span>
          </button>
        ))}
      {way === 'cash' && (
        <Cash
          total={total}
          busy={busy}
          onDone={() => pay({ cashPaise: total })}
        />
      )}
      {way === 'upi' && (
        <Upi
          total={total}
          busy={busy}
          onDone={() => pay({ upiPaise: total })}
        />
      )}
      {way === 'udhaar' && (
        <Udhaar
          busy={busy}
          onDone={(customer) => pay({ udhaarPaise: total, customer })}
        />
      )}
      {way === 'parts' && <Parts total={total} busy={busy} onDone={pay} />}
      <button
        type="button"
        onClick={() => (way ? setWay(undefined) : onBack())}
        className="quiet touch h-11 shrink-0 rounded-[11px] text-center text-muted"
      >
        {way ? words.otherWay : words.backToBill}
      </button>
    </div>
  );
}

/** The notes that a customer could give: every one that is enough. */
const notesFor = (total: number) =>
  [
    ...new Set([
      ...[5000, 10000, 20000, 50000].filter((note) => note > total),
      Math.ceil((total + 1) / 50000) * 50000,
    ]),
  ].slice(0, 3);

function Cash({
  total,
  busy,
  onDone,
}: {
  total: number;
  busy: boolean;
  onDone: () => void;
}) {
  const words = useWords();
  const [given, setGiven] = useState(total);
  return (
    <>
      <p className="font-[550]">{words.customerGives}</p>
      <div className="grid grid-cols-2 gap-2">
        {[total, ...notesFor(total)].map((note, index) => (
          <button
            key={note}
            type="button"
            aria-pressed={given === note}
            onClick={() => setGiven(note)}
            className="raised touch h-12 rounded-xl text-center font-semibold aria-pressed:outline-2 aria-pressed:outline-accent"
          >
            {index === 0 ? words.exact : money(note)}
          </button>
        ))}
      </div>
      <p role="status" className="big my-2 min-h-8 text-2xl">
        {given > total
          ? words.giveBackNow(money(given - total))
          : words.nothingBack}
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={onDone}
        className={mainClass}
      >
        {words.cashReceived}
      </button>
    </>
  );
}

function Upi({
  total,
  busy,
  onDone,
}: {
  total: number;
  busy: boolean;
  onDone: () => void;
}) {
  const words = useWords();
  return (
    <>
      <QrCode total={total} />
      <p className="text-muted">{words.checkUpi}</p>
      <button
        type="button"
        disabled={busy}
        onClick={onDone}
        className={mainClass}
      >
        {words.moneyReceived}
      </button>
    </>
  );
}

function QrCode({ total }: { total: number }) {
  const words = useWords();
  const { shop, nextNumber } = useTill();
  const [code, setCode] = useState('');
  const upiId = shop?.upiId;
  const name = shop?.name;

  useEffect(() => {
    if (!upiId || !name) return;
    let isOver = false;
    qrCode(upiAddress({ name, upiId }, total, nextNumber)).then(
      (address) => !isOver && setCode(address),
      (error) => console.error('qr:', error),
    );
    return () => {
      isOver = true;
    };
  }, [name, upiId, total, nextNumber]);

  if (!upiId) return <p>{words.noUpiId}</p>;
  return (
    <div className="text-center">
      {/* White in both themes, because a phone has to read it. */}
      <div className="mx-auto grid size-56 place-items-center rounded-2xl bg-white p-2">
        {code && (
          // eslint-disable-next-line @next/next/no-img-element -- made on the phone
          <img src={code} alt={words.scanToPay} className="size-full" />
        )}
      </div>
      <p className="mt-2 font-[550]">{words.scanToPay}</p>
      <p className="text-[13px] text-muted">{upiId}</p>
    </div>
  );
}

function Udhaar({
  busy,
  onDone,
}: {
  busy: boolean;
  onDone: (customer: Customer) => void;
}) {
  const words = useWords();
  const [customer, setCustomer] = useState<Customer>();
  return (
    <>
      <ChooseCustomer chosen={customer} onChoose={setCustomer} />
      <button
        type="button"
        disabled={busy || !customer}
        onClick={() => customer && onDone(customer)}
        className={mainClass}
      >
        {words.savePayment}
      </button>
    </>
  );
}

/** Part cash, part UPI. What is left becomes udhaar. */
function Parts({
  total,
  busy,
  onDone,
}: {
  total: number;
  busy: boolean;
  onDone: (paid: Paid) => void;
}) {
  const words = useWords();
  const [cash, setCash] = useState('');
  const [upi, setUpi] = useState('');
  const [customer, setCustomer] = useState<Customer>();
  const cashPaise = cash.trim() ? toPaise(cash) : 0;
  const upiPaise = upi.trim() ? toPaise(upi) : 0;
  const isWrong = cashPaise === undefined || upiPaise === undefined;
  const rest = isWrong ? 0 : total - cashPaise - upiPaise;

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Field
          label={words.inCash}
          value={cash}
          onChange={setCash}
          problem={cashPaise === undefined ? words.priceWrong : ''}
          autoFocus
          {...numberInput}
        />
        <Field
          label={words.byUpi}
          value={upi}
          onChange={setUpi}
          problem={upiPaise === undefined ? words.priceWrong : ''}
          {...numberInput}
        />
      </div>
      <p role="status" className="font-[550]">
        {!isWrong &&
          (rest > 0
            ? words.restUdhaar(money(rest))
            : rest < 0
              ? words.partsTooMuch(money(-rest))
              : words.partsDone)}
      </p>
      {!!upiPaise && upiPaise > 0 && upiPaise <= total && (
        <QrCode total={upiPaise} />
      )}
      {rest > 0 && <ChooseCustomer chosen={customer} onChoose={setCustomer} />}
      <button
        type="button"
        disabled={busy || isWrong || rest < 0 || (rest > 0 && !customer)}
        onClick={() =>
          !isWrong &&
          onDone({
            cashPaise,
            upiPaise,
            udhaarPaise: rest,
            customer: rest > 0 ? customer : undefined,
          })
        }
        className={mainClass}
      >
        {words.savePayment}
      </button>
    </>
  );
}

function ChooseCustomer({
  chosen,
  onChoose,
}: {
  chosen?: Customer;
  onChoose: (customer: Customer | undefined) => void;
}) {
  const words = useWords();
  const { customers, save } = useTill();
  const [find, setFind] = useState('');
  const [phone, setPhone] = useState('');
  const [problem, setProblem] = useState('');

  const typed = find.trim().toLowerCase();
  const found = customers
    .filter(
      (one) => one.name.toLowerCase().includes(typed) || one.phone === typed,
    )
    .sort((a, b) => b.owesPaise - a.owesPaise || a.name.localeCompare(b.name))
    .slice(0, 6);
  const isNew = typed && !found.some((one) => one.name.toLowerCase() === typed);

  async function add(event: FormEvent) {
    event.preventDefault();
    const clean = cleanPhone(phone);
    if (clean && !newShopSchema.shape.phone.safeParse(clean).success) {
      return setProblem(words.phoneWrong);
    }
    const customer = {
      id: crypto.randomUUID(),
      name: find.trim(),
      phone: clean || null,
    };
    try {
      await save({
        id: crypto.randomUUID(),
        kind: 'customer.create',
        content: customer,
      });
      onChoose({ ...customer, owesPaise: 0 });
    } catch (error) {
      console.error('customer:', error);
      setProblem(words.saveFailed);
    }
  }

  if (chosen) {
    return (
      <button
        type="button"
        onClick={() => onChoose(undefined)}
        className="raised flex min-h-14 items-center justify-between gap-3 rounded-xl px-4 font-semibold outline-2 outline-accent"
      >
        <span>
          {chosen.name}
          <span className="block text-[13px] font-normal text-muted">
            {chosen.owesPaise > 0
              ? words.owes(money(chosen.owesPaise))
              : words.owesNothing}
          </span>
        </span>
        <Icon name="tick" />
      </button>
    );
  }
  return (
    <div className="grid gap-2">
      <Field
        label={words.findCustomer}
        value={find}
        onChange={setFind}
        maxLength={80}
        autoComplete="off"
      />
      {found.map((customer) => (
        <button
          key={customer.id}
          type="button"
          onClick={() => onChoose(customer)}
          className="raised touch flex min-h-12 items-center justify-between gap-3 rounded-xl px-4 font-semibold"
        >
          <span className="min-w-0 truncate">{customer.name}</span>
          {customer.owesPaise > 0 && (
            <span className="shrink-0 text-[13px] font-normal text-muted">
              {words.owes(money(customer.owesPaise))}
            </span>
          )}
        </button>
      ))}
      {isNew && (
        <form
          onSubmit={add}
          noValidate
          className="outlined grid gap-3 rounded-xl p-3"
        >
          <Field
            label={words.customerPhone}
            value={phone}
            onChange={setPhone}
            problem={problem}
            type="tel"
            autoComplete="off"
          />
          <button className="raised touch h-12 rounded-xl text-center font-semibold">
            {words.addCustomer(find.trim())}
          </button>
        </form>
      )}
    </div>
  );
}
