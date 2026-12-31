import { formatMoney, lineAmount, type Unit } from './rules/money.ts';
import { showQuantity } from './show-quantity.ts';
import type { Words } from './words/en.ts';

/** A bill as the screens show it, from the phone or from the server. */
export interface BillToShow {
  number: string;
  lines: { name: string; unit: Unit; quantity: number; pricePaise: number }[];
  discountPaise: number;
  roundOffPaise: number;
  totalPaise: number;
  cashPaise: number;
  upiPaise: number;
  udhaarPaise: number;
}

/** The bill as text for WhatsApp. */
export function billMessage(
  words: Words,
  shop: { name: string; phone: string },
  bill: BillToShow,
) {
  const money = formatMoney;
  return [
    `*${shop.name}*`,
    words.billNumber(bill.number),
    '',
    ...bill.lines.map(
      (line) =>
        `${line.name} × ${showQuantity(line.quantity, line.unit)}: ${money(lineAmount(line.pricePaise, line.unit, line.quantity))}`,
    ),
    '',
    bill.discountPaise > 0 &&
      `${words.discount}: -${money(bill.discountPaise)}`,
    bill.roundOffPaise !== 0 &&
      `${words.roundOff}: ${money(bill.roundOffPaise)}`,
    `*${words.total}: ${money(bill.totalPaise)}*`,
    bill.cashPaise > 0 && words.message.paidCash(money(bill.cashPaise)),
    bill.upiPaise > 0 && words.message.paidUpi(money(bill.upiPaise)),
    bill.udhaarPaise > 0 && words.message.udhaar(money(bill.udhaarPaise)),
    '',
    words.message.thanks,
    shop.phone,
  ]
    .filter((line) => line !== false)
    .join('\n');
}

/** Opens WhatsApp with the text. Without a number, the person chooses the chat. */
export const whatsAppAddress = (text: string, phone?: string | null) =>
  `https://wa.me/${phone ? `91${phone}` : ''}?text=${encodeURIComponent(text)}`;
