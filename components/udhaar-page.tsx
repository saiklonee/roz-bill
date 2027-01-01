'use client';

import Link from 'next/link';
import { useState } from 'react';
import { owesText } from '../lib/owes-text';
import { useTill } from '../lib/phone/till';
import { formatMoney as money } from '../lib/rules/money';
import { shopDay } from '../lib/rules/shop-day';
import { showDay } from '../lib/show-time';
import { useLanguage, useWords } from '../lib/words';
import type { Owing } from '../server/who-owes';
import { Avatar } from './avatar';
import { Icon } from './icon';
import { Page } from './page';
import { SearchField } from './search-field';
import { useShop, WaitingNote } from './shop-frame';
import { useFreshPage } from './use-fresh-page';

/**
 * Who owes how much. The balances come from the phone, so they are right without internet too.
 * Only the date of the last payment comes from the server.
 */
export function UdhaarPage({ owing }: { owing: Owing[] }) {
  const words = useWords();
  const language = useLanguage();
  const { id } = useShop();
  const { customers, isReady } = useTill();
  const [find, setFind] = useState('');
  useFreshPage();

  const lastPaid = new Map(owing.map((one) => [one.id, one.lastPaidAt]));
  const typed = find.trim().toLowerCase();
  const shown = customers
    .filter(
      (one) => one.name.toLowerCase().includes(typed) || one.phone === typed,
    )
    .sort((a, b) => b.owesPaise - a.owesPaise || a.name.localeCompare(b.name));
  const owes = customers.filter((one) => one.owesPaise > 0);
  const total = owes.reduce((sum, one) => sum + one.owesPaise, 0);

  return (
    <Page
      title={words.pages.udhaar}
      action={<WaitingNote className="lg:hidden" />}
    >
      {customers.length === 0 ? (
        <p className="text-muted">
          {isReady ? words.udhaarEmpty : words.gettingShop}
        </p>
      ) : (
        <div className="split">
          <div>
            {owes.length > 0 ? (
              <section className="lead mb-4 rounded-2xl p-5">
                <h2 className="text-muted">{words.toCollect}</h2>
                <p className="big mt-1 text-[40px] leading-tight">
                  {money(total)}
                </p>
                <p className="mt-1 text-muted">
                  {words.customers(owes.length)}
                </p>
              </section>
            ) : (
              <p className="mb-4 text-muted">{words.nobodyOwes}</p>
            )}
            <div className="flex">
              <SearchField
                label={words.searchCustomer}
                value={find}
                onChange={setFind}
              />
            </div>
          </div>
          <div>
            {shown.length === 0 && (
              <p className="mt-4 text-muted">{words.noCustomer}</p>
            )}
            <ul className="rows max-lg:mt-3">
              {shown.map((customer) => {
                const paidAt = lastPaid.get(customer.id);
                return (
                  <li key={customer.id}>
                    <Link
                      href={`/shop/${id}/udhaar/${customer.id}`}
                      className="quiet flex min-h-16 items-center gap-3 px-4 py-2.5"
                    >
                      <Avatar of="customer" name={customer.name} />
                      <span className="min-w-0 flex-1 leading-[1.35]">
                        <span className="block truncate font-semibold">
                          {customer.name}
                        </span>
                        {customer.owesPaise > 0 && paidAt && (
                          <span className="block text-[13px] text-muted">
                            {words.lastPaid(
                              showDay(shopDay(new Date(paidAt)), language),
                            )}
                          </span>
                        )}
                      </span>
                      {customer.owesPaise > 0 ? (
                        <span className="shrink-0 font-semibold">
                          {money(customer.owesPaise)}
                        </span>
                      ) : (
                        <span className="shrink-0 text-muted">
                          {owesText(words, customer.owesPaise)}
                        </span>
                      )}
                      <span className="text-muted">
                        <Icon name="right" size={18} />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
    </Page>
  );
}
