import Dexie, { type EntityTable } from 'dexie';
import type { NewBill, Operation, Refusal } from '../operations.ts';
import { shopDay as dayOf } from '../rules/shop-day.ts';
import type { Customer, PhoneCopy, PhoneItem } from './copy.ts';

export type Waiting = Operation & {
  /** Counts up by itself, so the oldest goes first. */
  order: number;
  /** The server said no. It stays here until someone has looked at it. */
  refused?: Refusal;
};

export type About = Pick<
  PhoneCopy,
  'letter' | 'lastNumber' | 'shop' | 'day'
> & {
  id: 1;
  /** When the server last took something from this phone. */
  sentAt?: number;
};

/** The database on the phone. Each shop and person has their own. */
export class PhoneDatabase extends Dexie {
  items!: EntityTable<PhoneItem, 'id'>;
  customers!: EntityTable<Customer, 'id'>;
  waiting!: EntityTable<Waiting, 'order'>;
  about!: EntityTable<About, 'id'>;

  constructor(shopId: string, userId: string) {
    super(`rozbill:${shopId}:${userId}`);
    this.version(1).stores({
      items: 'id',
      customers: 'id',
      waiting: '++order',
      about: 'id',
    });
  }

  private get all() {
    return [this.items, this.customers, this.waiting, this.about];
  }

  /** Saves on the phone. Only after that does the screen say "done". */
  save(operation: Operation) {
    return this.transaction('rw', this.all, async () => {
      // Dexie fills in "order".
      await this.waiting.add(operation as Waiting);
      await this.show(operation);
    });
  }

  /** The same, and the bill gets the next number of this phone. */
  saveBill(bill: Omit<NewBill, 'number'>) {
    return this.transaction('rw', this.all, async () => {
      const about = await this.about.get(1);
      if (!about) throw new Error('This phone has no letter yet');
      const lastNumber = about.lastNumber + 1;
      await this.about.update(1, { lastNumber });
      const numbered = { ...bill, number: `${about.letter}-${lastNumber}` };
      await this.save({
        id: crypto.randomUUID(),
        kind: 'bill.create',
        content: numbered,
      });
      return numbered;
    });
  }

  /** Puts the copy of the server here, and on top of it what is still waiting. */
  takeCopy(copy: PhoneCopy) {
    return this.transaction('rw', this.all, async () => {
      const { letter, lastNumber, shop, day, items, customers } = copy;
      const here = await this.about.get(1);
      await this.about.put({
        id: 1,
        letter,
        // A bill that waits here has a number the server does not know yet.
        lastNumber: Math.max(lastNumber, here?.lastNumber ?? 0),
        shop,
        day,
        sentAt: here?.sentAt,
      });
      await this.items.clear();
      await this.items.bulkPut(items);
      await this.customers.clear();
      await this.customers.bulkPut(customers);
      for (const operation of await this.waiting.toArray()) {
        if (!operation.refused) await this.show(operation);
      }
    });
  }

  /** What an operation changes on this phone, before the server knows about it. */
  private async show({ kind, content }: Operation) {
    if (kind === 'customer.create') {
      await this.customers.put({ ...content, owesPaise: 0 });
    } else if (kind === 'item.quick_add') {
      await this.items.put({
        ...content,
        picture: 'box',
        colour: 'own',
        photoId: null,
        category: null,
        sold: 0,
        isOut: false,
      });
    } else if (kind === 'bill.create' && content.customerId) {
      await this.customers
        .where('id')
        .equals(content.customerId)
        .modify((customer) => {
          customer.owesPaise += content.udhaarPaise;
        });
    } else if (kind === 'udhaar.receive') {
      await this.customers
        .where('id')
        .equals(content.customerId)
        .modify((customer) => {
          customer.owesPaise -= content.amountPaise;
        });
    } else if (kind === 'customer.phone') {
      await this.customers.update(content.customerId, { phone: content.phone });
    } else if (kind === 'day.open') {
      const shopDay = dayOf(new Date(content.openedAt));
      const about = await this.about.get(1);
      if ((about?.day?.shopDay ?? '') < shopDay) {
        await this.about.update(1, {
          day: { shopDay, openedAt: content.openedAt, isClosed: false },
        });
      }
    }
  }
}
