import { categories, commonItems } from '../lib/common-items.ts';
import { billTotals } from '../lib/rules/bill-totals.ts';
import { expectedCash } from '../lib/rules/expected-cash.ts';
import { lineAmount } from '../lib/rules/money.ts';
import { shopDay } from '../lib/rules/shop-day.ts';
import type { Language } from '../lib/words/language.ts';

// Makes 30 believable days for a demo shop: only the rows, no database. The same start gives
// the same shop, so a test can check it.

/** Name, price and cost in rupees, how often it sells, and what people take at a time. */
const goods: [string, number, number, number, number[]][] = [
  ['Milk 500 ml', 30, 27, 14, [1, 1, 2, 2, 4]],
  ['Egg', 7, 5.8, 10, [6, 6, 12, 30]],
  ['Bread', 45, 38, 9, [1, 1, 2]],
  ['Glucose biscuits', 10, 8.5, 9, [1, 2, 5]],
  ['Sugar', 48, 42, 7, [500, 1000, 2000]],
  ['Potato', 32, 24, 7, [500, 1000, 2000]],
  ['Onion', 38, 28, 7, [500, 1000, 2000]],
  ['Toor dal', 160, 138, 5, [250, 500, 1000]],
  ['Rice', 62, 53, 5, [1000, 2000, 5000]],
  ['Potato chips', 20, 17, 7, [1, 2, 3]],
  ['Tea 250 g', 140, 122, 4, [1]],
  ['Sunflower oil 1 L', 145, 131, 4, [1, 1, 2]],
  ['Bath soap', 38, 32, 4, [1, 2, 4]],
  ['Curd 400 g', 35, 30, 5, [1, 1, 2]],
  ['Wheat flour 5 kg', 260, 232, 3, [1]],
  ['Noodles', 15, 12.5, 5, [1, 2, 4]],
  ['Salt 1 kg', 28, 24, 3, [1]],
  ['Washing powder 1 kg', 110, 95, 2, [1]],
  ['Moong dal', 130, 112, 2, [250, 500]],
  ['Shampoo sachet', 3, 2.4, 4, [2, 5, 10]],
  ['Toothpaste', 62, 52, 2, [1]],
  ['Dish wash bar', 10, 8.2, 3, [1, 2]],
  ['Coffee 50 g', 95, 82, 1, [1]],
  ['Turmeric 100 g', 32, 26, 1, [1]],
  ['Chilli powder 100 g', 45, 37, 1, [1]],
  ['Matchbox', 2, 1.6, 3, [1, 5]],
];
/** These run low today, so the page Today has something to say. */
const runLow = ['Bath soap', 'Tea 250 g', 'Noodles'];

/**
 * People who take on udhaar. Without phone numbers: a made-up number can belong to someone, and
 * the reminder opens WhatsApp.
 */
const people = {
  en: [
    'Suresh',
    'Lata',
    'Imran',
    'Meena',
    'Ganesh',
    'Farida',
    'Vijay',
    'Anita',
  ],
  hi: ['सुरेश', 'लता', 'इमरान', 'मीना', 'गणेश', 'फ़रीदा', 'विजय', 'अनीता'],
};

const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;

/** Always the same row of "random" numbers from 0 to 1 (mulberry32). */
function numbers(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

type Row = Record<string, string | number | null>;

export function demoDays(
  now: Date,
  shop: {
    shopId: string;
    userId: string;
    deviceId: string;
    language: Language;
  },
) {
  const random = numbers(7);
  const pick = <T>(from: readonly T[]) =>
    from[Math.floor(random() * from.length)]!;
  const row = (rest: Row, at: number) => ({
    id: crypto.randomUUID(),
    shop_id: shop.shopId,
    ...rest,
    created_at: new Date(at).toISOString(),
  });

  const today = Date.parse(`${shopDay(now)}T04:00:00+05:30`);
  const firstDay = today - 29 * day;

  const items = goods.map(([en, price, cost, often, quantities]) => {
    const common = commonItems.find((one) => one.en === en)!;
    const { unit, picture } = common;
    return {
      en,
      often,
      quantities,
      cost_paise: Math.round(cost * 100),
      lowAt: unit === 'piece' ? 8 : 5000,
      left: 0,
      row: row(
        {
          name: common[shop.language],
          unit,
          price_paise: price * 100,
          picture,
          category: categories[common.category][shop.language],
          low_at: unit === 'piece' ? 8 : 5000,
        },
        firstDay,
      ) as Row & { id: string },
      unit,
      price_paise: price * 100,
    };
  });
  type DemoItem = (typeof items)[number];
  const basket = items.flatMap((item) =>
    Array<DemoItem>(item.often).fill(item),
  );
  const customers = people[shop.language].map((name) => ({
    owes: 0,
    row: row({ name }, firstDay),
  }));

  // In this order, because later tables point to earlier ones.
  const rows = {
    items: items.map((item) => item.row),
    item_costs: items.map((item) =>
      row({ item_id: item.row.id, cost_paise: item.cost_paise }, firstDay),
    ),
    customers: customers.map((customer) => customer.row),
    day_sessions: [] as Row[],
    bills: [] as Row[],
    bill_items: [] as Row[],
    bill_item_costs: [] as Row[],
    payments: [] as Row[],
    udhaar_entries: [] as Row[],
    stock_movements: [] as Row[],
    cash_movements: [] as Row[],
    day_closes: [] as Row[],
  };

  function move(item: DemoItem, kind: string, quantity: number, at: number) {
    item.left += quantity;
    rows.stock_movements.push(
      row({ item_id: item.row.id, kind, quantity, bill_id: null }, at),
    );
  }

  function makeDay(start: number) {
    const shop_day = shopDay(new Date(start));
    const isToday = start === today;
    // Around seven. Early in the morning the shop of today has been open for a while too.
    const opens = Math.max(
      start,
      Math.min(
        start + 3 * hour + random() * 20 * minute,
        isToday ? now.getTime() - 3 * hour : Infinity,
      ),
    );
    const closes = start + 17.5 * hour + random() * 20 * minute;
    const until = Math.min(closes, now.getTime() - minute);
    const cash = {
      openingPaise: 50_000,
      billsPaise: 0,
      udhaarPaise: 0,
      inPaise: 0,
      outPaise: 0,
      refundsPaise: 0,
    };
    rows.day_sessions.push(
      row(
        {
          shop_day,
          opening_cash_paise: cash.openingPaise,
          opened_by: shop.userId,
          opened_at: new Date(opens).toISOString(),
        },
        opens,
      ),
    );

    for (const item of items) {
      if (start === firstDay) {
        move(item, 'start', item.unit === 'piece' ? 60 : 40_000, start);
      } else if (
        item.left < item.lowAt * 3 &&
        !(start > today - 8 * day && runLow.includes(item.en))
      ) {
        move(item, 'purchase', item.unit === 'piece' ? 60 : 40_000, opens);
      }
    }

    function pay(
      kind: string,
      method: string,
      amount: number,
      at: number,
      of: Row,
    ) {
      const payment = row(
        {
          kind,
          method,
          amount_paise: amount,
          bill_id: null,
          customer_id: null,
          shop_day,
          received_at: new Date(at).toISOString(),
          ...of,
        },
        at,
      );
      rows.payments.push(payment);
      return payment.id;
    }

    function owe(
      customer: (typeof customers)[number],
      kind: string,
      amount: number,
      at: number,
      of: Row,
    ) {
      customer.owes += amount;
      rows.udhaar_entries.push(
        row(
          {
            customer_id: customer.row.id,
            kind,
            amount_paise: amount,
            bill_id: null,
            payment_id: null,
            ...of,
          },
          at,
        ),
      );
    }

    const isWeekend = [0, 6].includes(new Date(start).getUTCDay());
    const fullDay = 13 + Math.floor(random() * 6) + (isWeekend ? 5 : 0);
    const billCount = Math.ceil((fullDay * (until - opens)) / (closes - opens));
    const times = Array.from(
      { length: billCount },
      () => opens + random() * (until - opens),
    ).sort((a, b) => a - b);
    times.forEach((time, index) => {
      const bill_id = crypto.randomUUID();
      const sold_at = new Date(time).toISOString();
      const inBasket = new Set(
        Array.from({ length: 1 + Math.floor(random() * 5) }, () =>
          pick(basket),
        ),
      );
      const lines = [...inBasket]
        .map((item) => ({
          item,
          unit: item.unit,
          pricePaise: item.price_paise,
          quantity: pick(item.quantities),
        }))
        // Nobody buys what is not there.
        .filter(({ item, quantity }) => item.left >= quantity);
      if (lines.length === 0) return;
      const totals = billTotals(lines);
      const chance = random();
      const paidWith = chance < 0.52 ? 'cash' : chance < 0.9 ? 'upi' : 'udhaar';
      const customer = paidWith === 'udhaar' ? pick(customers) : undefined;
      rows.bills.push({
        id: bill_id,
        shop_id: shop.shopId,
        number: `A-${rows.bills.length + 1}`,
        device_id: shop.deviceId,
        made_by: shop.userId,
        sold_at,
        shop_day,
        subtotal_paise: totals.subtotalPaise,
        round_off_paise: totals.roundOffPaise,
        discount_paise: 0,
        total_paise: totals.totalPaise,
        customer_id: customer?.row.id ?? null,
        cancelled_at: null,
        cancelled_by: null,
        created_at: sold_at,
      });
      for (const { item, unit, pricePaise, quantity } of lines) {
        const line = row(
          {
            bill_id,
            item_id: item.row.id,
            name: item.row.name!,
            unit,
            quantity,
            price_paise: pricePaise,
            amount_paise: lineAmount(pricePaise, unit, quantity),
          },
          time,
        );
        rows.bill_items.push(line);
        rows.bill_item_costs.push(
          row({ bill_item_id: line.id, cost_paise: item.cost_paise }, time),
        );
        move(item, 'sale', -quantity, time);
        rows.stock_movements.at(-1)!.bill_id = bill_id;
      }
      if (customer) {
        owe(customer, 'given', totals.totalPaise, time, { bill_id });
      } else {
        pay('bill', paidWith, totals.totalPaise, time, { bill_id });
        if (paidWith === 'cash') cash.billsPaise += totals.totalPaise;
      }

      // Once a week someone brings everything back.
      if (paidWith === 'cash' && index === 3 && (start / day) % 7 < 1) {
        const at = Math.min(time + 5 * minute, until);
        Object.assign(rows.bills.at(-1)!, {
          cancelled_at: new Date(at).toISOString(),
          cancelled_by: shop.userId,
        });
        for (const { item, quantity } of lines) {
          move(item, 'cancel', quantity, at);
          rows.stock_movements.at(-1)!.bill_id = bill_id;
        }
        pay('refund', 'cash', totals.totalPaise, at, { bill_id });
        cash.refundsPaise += totals.totalPaise;
      }
    });

    // Who owes the most pays half of it, every second day.
    const most = customers.reduce((a, b) => (b.owes > a.owes ? b : a));
    if (Math.round((start - firstDay) / day) % 2 === 1 && most.owes >= 40_000) {
      const amount = Math.floor(most.owes / 2 / 1000) * 1000;
      const method = random() < 0.6 ? 'cash' : 'upi';
      const at = opens + (until - opens) * 0.8;
      const of = { customer_id: most.row.id };
      const payment_id = pay('udhaar', method, amount, at, of);
      owe(most, 'paid', -amount, at, { payment_id });
      if (method === 'cash') cash.udhaarPaise += amount;
    }

    // The milk is paid from the drawer when there is enough in it.
    const drawer = expectedCash(cash);
    const milk = 20_000 + Math.floor(random() * 5) * 5000;
    if (drawer > milk) {
      cash.outPaise = milk;
      rows.cash_movements.push(
        row(
          {
            direction: 'out',
            amount_paise: milk,
            reason: 'supplier',
            note: items[0]!.row.name!,
            shop_day,
          },
          opens + (until - opens) * 0.7,
        ),
      );
    }

    if (!isToday) {
      const expected_paise = expectedCash(cash);
      const difference = pick([0, 0, 0, 0, 0, -2000, -5000, 1000]);
      rows.day_closes.push(
        row(
          {
            shop_day,
            expected_paise,
            counted_paise: expected_paise + difference,
            closed_by: shop.userId,
          },
          closes + 10 * minute,
        ),
      );
    }
  }

  for (let start = firstDay; start <= today; start += day) makeDay(start);

  // Less came with the last delivery of these, so they run low now. Since then the stock only
  // went down to what is left, so it was never below that.
  for (const item of items.filter((one) => runLow.includes(one.en))) {
    const last = rows.stock_movements.findLast(
      (one) =>
        one.item_id === item.row.id &&
        (one.kind === 'purchase' || one.kind === 'start'),
    )!;
    const less = Math.min(item.left - 4, Number(last.quantity) - 1);
    if (less > 0) last.quantity = Number(last.quantity) - less;
  }
  return rows;
}
