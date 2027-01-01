'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { readSampleAction } from '../app/shop/[shopId]/actions';
import { sendBillPhoto, type ReadOutcome } from '../lib/photo';
import { useLanguage, useWords } from '../lib/words';
import { Busy } from './busy';
import { Icon } from './icon';
import { Page } from './page';
import { useShop } from './shop-frame';

const buttonClass =
  'go mt-5 flex h-[54px] w-full items-center justify-center gap-2.5 rounded-xl px-4 font-semibold';

/** Takes a photo of a supplier bill. What it says is checked on the next page. */
export function BillPhotoPage() {
  const words = useWords();
  const language = useLanguage();
  const router = useRouter();
  const shop = useShop();
  const list = `/shop/${shop.id}/items`;
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  async function read(send: (id: string) => Promise<ReadOutcome>) {
    const id = crypto.randomUUID();
    setProblem('');
    setBusy(true);
    const outcome = await send(id).catch(() => 'notRead' as const);
    if (outcome === 'ready') return router.push(`${list}/photo/${id}`);
    setBusy(false);
    setProblem(words.readProblems[outcome]);
  }

  return (
    <Page title={words.billPhoto} back={list}>
      <div className="max-w-md">
        <p>{words.billPhotoText}</p>
        {shop.isDemo ? (
          <>
            <p className="mt-3 text-muted">{words.sampleText}</p>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                read((id) => readSampleAction(shop.id, { id, language }))
              }
              className={buttonClass}
            >
              {busy ? <Busy>{words.reading}</Busy> : words.useSample}
            </button>
          </>
        ) : (
          <>
            <p className="mt-3 text-muted">{words.billPhotoTips}</p>
            <label
              className={`${buttonClass} cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent`}
            >
              {busy ? (
                <Busy>{words.reading}</Busy>
              ) : (
                <>
                  <Icon name="camera" />
                  {words.takePhoto}
                </>
              )}
              <input
                type="file"
                accept="image/*"
                disabled={busy}
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void read((id) => sendBillPhoto(shop.id, id, file));
                  // So that the same file can be chosen again.
                  event.target.value = '';
                }}
              />
            </label>
            <p className="mt-3 text-[13px] text-muted">
              {words.billPhotoPrivacy}
            </p>
          </>
        )}
        <p role="alert" className="mt-4 font-semibold empty:hidden">
          {problem}
        </p>
      </div>
    </Page>
  );
}
