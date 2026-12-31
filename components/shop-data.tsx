'use client';

import Dexie from 'dexie';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { deleteShopAction } from '../app/shop/[shopId]/actions';
import { forgetShop } from '../lib/phone/app-copy';
import { useTill } from '../lib/phone/till';
import { useWords } from '../lib/words';
import { Busy } from './busy';
import { Field } from './field';
import { Icon } from './icon';
import { Modal } from './modal';
import { useShop } from './shop-frame';

const lists = ['bills', 'bill-items', 'items', 'udhaar'] as const;

/** Download everything, or delete everything. Only for the owner. */
export function ShopData() {
  const words = useWords();
  const { id } = useShop();
  const [isDeleting, setDeleting] = useState(false);
  return (
    <section className="raised grid gap-3 rounded-2xl p-4 lg:p-5">
      <h2 className="big text-lg">{words.downloadTitle}</h2>
      <p className="text-muted">{words.downloadText}</p>
      <div className="grid grid-cols-2 gap-2">
        {lists.map((name) => (
          <a
            key={name}
            href={`/api/shop/${id}/download/${name}`}
            download
            className="raised touch flex items-center justify-center rounded-xl p-3 text-center font-semibold"
          >
            {words.downloads[name]}
          </a>
        ))}
      </div>
      <Link
        href="/privacy"
        className="touch flex items-center gap-2 font-semibold"
      >
        <span className="flex-1">{words.privacyTitle}</span>
        <Icon name="right" size={16} />
      </Link>
      <button
        onClick={() => setDeleting(true)}
        className="quiet touch rounded-xl p-3 text-center font-semibold"
      >
        {words.deleteShop}
      </button>
      {isDeleting && <DeleteWindow onClose={() => setDeleting(false)} />}
    </section>
  );
}

function DeleteWindow({ onClose }: { onClose: () => void }) {
  const words = useWords();
  const shop = useShop();
  const { waiting } = useTill();
  const [name, setName] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (name.trim() !== shop.name) return setProblem(words.deleteNameWrong);
    setProblem('');
    setBusy(true);
    const userId = await deleteShopAction(shop.id, name.trim()).catch(
      () => undefined,
    );
    if (!userId) {
      setBusy(false);
      return setProblem(words.notDeleted);
    }
    // The server has said yes. Now what this phone kept can go too.
    forgetShop();
    localStorage.removeItem(`device:${shop.id}:${userId}`);
    await Dexie.delete(`rozbill:${shop.id}:${userId}`).catch(() => {});
    location.replace('/');
  }

  return (
    <Modal title={words.deleteTitle(shop.name)} onClose={onClose}>
      <form onSubmit={submit} noValidate className="grid gap-4">
        <p className="text-muted">{words.deleteText}</p>
        {waiting.length > 0 && (
          <p className="font-semibold">{words.deleteWaiting(waiting.length)}</p>
        )}
        <Field
          label={words.deleteTypeName(shop.name)}
          value={name}
          onChange={setName}
          problem={problem}
          autoComplete="off"
        />
        <button
          disabled={busy}
          className="raised touch rounded-xl p-3 text-center font-semibold"
        >
          {busy ? <Busy>{words.deleting}</Busy> : words.deleteForever}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="quiet touch rounded-xl p-3 text-center font-semibold"
        >
          {words.keepShop}
        </button>
      </form>
    </Modal>
  );
}
