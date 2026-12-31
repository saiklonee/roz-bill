'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useTill } from '../lib/phone/till';
import { useWords } from '../lib/words';
import { ItemForm } from './item-form';
import { Page } from './page';
import { ScanWindow } from './scan-window';
import { useShop } from './shop-frame';

/** Adds one item, or many: after "Save and scan the next" the camera opens again. */
export function NewItemPage({ code: firstCode }: { code?: string }) {
  const words = useWords();
  const router = useRouter();
  const { items, refresh } = useTill();
  const list = `/shop/${useShop().id}/items`;
  const [form, setForm] = useState({ number: 1, code: firstCode });
  const [isScanning, setScanning] = useState(false);

  function onSaved(next: 'list' | 'scan') {
    void refresh();
    // The list that the browser kept is old now.
    router.refresh();
    if (next === 'list') return router.push(list);
    setForm({ number: form.number + 1, code: undefined });
    setScanning(true);
  }

  function onCode(code: string) {
    setScanning(false);
    const known = items.find((item) => item.barcode === code);
    if (known) router.push(`${list}/${known.id}`);
    else setForm({ number: form.number + 1, code });
  }

  return (
    <Page title={words.newItemTitle} back={list}>
      <ItemForm key={form.number} code={form.code} onSaved={onSaved} />
      {isScanning && (
        <ScanWindow onCode={onCode} onClose={() => setScanning(false)} />
      )}
    </Page>
  );
}
