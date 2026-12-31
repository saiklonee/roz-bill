import { z } from 'zod';
import { barcode, itemName } from './item.ts';
import { units } from './rules/money.ts';

// What a phone can send. Each has an id from the phone and becomes one transaction.

const paise = z.int().min(0).max(2_000_000_000);

const billSchema = z.object({
  id: z.uuid(),
  number: z.string().regex(/^[A-Z]{1,2}-\d{1,7}$/),
  soldAt: z.iso.datetime(),
  lines: z
    .array(
      z.object({
        id: z.uuid(),
        itemId: z.uuid(),
        name: itemName,
        unit: z.enum(units),
        pricePaise: z.int().min(0).max(10_000_000),
        quantity: z.int().min(1).max(100_000_000),
      }),
    )
    .min(1)
    .max(200),
  discountPaise: paise,
  totalPaise: paise,
  // How it was paid. Together these are the total.
  cashPaise: paise,
  upiPaise: paise,
  udhaarPaise: paise,
  customerId: z.uuid().nullable(),
});
export type NewBill = z.infer<typeof billSchema>;

const phone = z.string().regex(/^[6-9]\d{9}$/);

const customerSchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(80),
  phone: phone.nullable(),
});

const customerPhoneSchema = z.object({ customerId: z.uuid(), phone });

/** A customer pays udhaar back, all of it or a part. */
const receiveSchema = z.object({
  id: z.uuid(),
  customerId: z.uuid(),
  amountPaise: paise.min(1),
  method: z.enum(['cash', 'upi']),
  at: z.iso.datetime(),
});
export type Received = z.infer<typeof receiveSchema>;

const quickItemSchema = z.object({
  id: z.uuid(),
  name: itemName,
  barcode: barcode.nullable(),
  unit: z.enum(units),
  pricePaise: z.int().min(0).max(10_000_000),
});

const openSchema = z.object({
  openingPaise: paise,
  openedAt: z.iso.datetime(),
});

/** Why cash came in or went out without a bill. */
export const cashReasons = ['supplier', 'home', 'change', 'other'] as const;
export type CashReason = (typeof cashReasons)[number];

const cashMoveSchema = z.object({
  id: z.uuid(),
  direction: z.enum(['in', 'out']),
  reason: z.enum(cashReasons),
  note: z.string().trim().max(80).nullable(),
  amountPaise: paise.min(1),
  at: z.iso.datetime(),
});

const id = z.uuid();
export const operationSchema = z.discriminatedUnion('kind', [
  z.object({ id, kind: z.literal('bill.create'), content: billSchema }),
  z.object({
    id,
    kind: z.literal('bill.cancel'),
    content: z.object({ billId: z.uuid() }),
  }),
  z.object({ id, kind: z.literal('customer.create'), content: customerSchema }),
  z.object({
    id,
    kind: z.literal('customer.phone'),
    content: customerPhoneSchema,
  }),
  z.object({ id, kind: z.literal('udhaar.receive'), content: receiveSchema }),
  z.object({
    id,
    kind: z.literal('item.quick_add'),
    content: quickItemSchema,
  }),
  z.object({ id, kind: z.literal('day.open'), content: openSchema }),
  z.object({ id, kind: z.literal('cash.move'), content: cashMoveSchema }),
]);
export type Operation = z.infer<typeof operationSchema>;

export const syncSchema = z.object({
  shopId: z.uuid(),
  deviceId: z.uuid(),
  operations: z.array(z.unknown()).max(50),
});

/** Why the server did not take an operation. The word files say it in plain language. */
export const refusals = [
  'wrongForm',
  'wrongTotal',
  'wrongTime',
  'tooMuchDiscount',
  'unknownItem',
  'unknownCustomer',
  'unknownBill',
  'numberTaken',
  'ownerOnly',
  'tooMany',
  'differentContent',
] as const;
export type Refusal = (typeof refusals)[number];

export interface SyncAnswer {
  id: string;
  /** Not there when the server took it. */
  refused?: Refusal;
}
