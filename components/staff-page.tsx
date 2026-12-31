'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import {
  inviteStaffAction,
  removeStaffAction,
  setStaffDiscountAction,
} from '../app/shop/[shopId]/actions';
import { whatsAppAddress } from '../lib/bill-message';
import { photoUrl } from '../lib/photo';
import { showDayAndTime } from '../lib/show-time';
import { useLanguage, useWords } from '../lib/words';
import type { StaffView } from '../server/staff';
import { Avatar } from './avatar';
import { Busy } from './busy';
import { Field } from './field';
import { Modal } from './modal';
import { Page } from './page';
import { useShop } from './shop-frame';
import { toast } from './toast';

const cardClass = 'raised grid gap-4 rounded-2xl p-4 lg:p-5';

/** Who else makes bills here: invite them, limit their discount, or remove them. */
export function StaffPage({ staff }: { staff: StaffView }) {
  const words = useWords();
  const { id } = useShop();
  return (
    <Page title={words.staff} back={`/shop/${id}/more`}>
      <div className="grid max-w-xl gap-5">
        <People people={staff.people} />
        <Invite until={staff.inviteUntil} />
        <Discount percent={staff.discountPercent} />
      </div>
    </Page>
  );
}

function People({ people }: { people: StaffView['people'] }) {
  const words = useWords();
  const { id } = useShop();
  const [removing, setRemoving] = useState<StaffView['people'][number]>();
  return (
    <section className={cardClass}>
      <p className="text-muted">{words.staffCan}</p>
      {people.length === 0 ? (
        <p className="font-semibold">{words.noStaff}</p>
      ) : (
        <ul>
          {people.map((person) => (
            <li
              key={person.userId}
              className="flex min-h-14 items-center gap-3 border-b border-line py-1.5 last:border-0"
            >
              <Avatar
                of="person"
                name={person.name}
                photo={photoUrl(id, person.photoId)}
              />
              <span className="min-w-0 flex-1 font-semibold break-words">
                {person.name}
              </span>
              <button
                onClick={() => setRemoving(person)}
                aria-label={words.removePerson(person.name)}
                className="quiet touch rounded-xl px-3 font-semibold"
              >
                {words.remove}
              </button>
            </li>
          ))}
        </ul>
      )}
      {removing && (
        <RemoveWindow
          person={removing}
          onClose={() => setRemoving(undefined)}
        />
      )}
    </section>
  );
}

function RemoveWindow({
  person,
  onClose,
}: {
  person: StaffView['people'][number];
  onClose: () => void;
}) {
  const words = useWords();
  const { id } = useShop();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function remove() {
    setBusy(true);
    const outcome = await removeStaffAction(id, person.userId).catch(
      () => 'notSaved' as const,
    );
    setBusy(false);
    if (outcome !== 'saved') return toast(words.notSaved);
    onClose();
    router.refresh();
  }
  return (
    <Modal title={words.removePerson(person.name)} onClose={onClose}>
      <p className="text-muted">{words.removePersonText}</p>
      <button
        onClick={remove}
        disabled={busy}
        className="raised touch mt-5 w-full rounded-xl p-3 text-center font-semibold"
      >
        {busy ? <Busy>{words.saving}</Busy> : words.remove}
      </button>
      <button
        onClick={onClose}
        className="quiet touch mt-2 w-full rounded-xl p-3 text-center font-semibold"
      >
        {words.close}
      </button>
    </Modal>
  );
}

function Invite({ until }: { until: string | null }) {
  const words = useWords();
  const language = useLanguage();
  const { id, name } = useShop();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState('');

  async function invite() {
    setBusy(true);
    const token = await inviteStaffAction(id).catch(() => undefined);
    setBusy(false);
    if (!token) return toast(words.notSaved);
    setLink(`${location.origin}/join/${token}`);
    router.refresh();
  }
  const copy = () =>
    navigator.clipboard.writeText(link).then(
      () => toast(words.copied),
      () => toast(words.notCopied),
    );

  return (
    <section className={cardClass}>
      <h2 className="big text-lg">{words.inviteTitle}</h2>
      <p className="text-muted">{words.inviteText}</p>
      {link ? (
        <>
          <p className="outlined rounded-xl p-3.5 break-all">{link}</p>
          <a
            href={whatsAppAddress(words.message.invite(name, link))}
            target="_blank"
            rel="noreferrer"
            className="go touch rounded-xl p-3 text-center font-semibold"
          >
            {words.openWhatsApp}
          </a>
          <button
            onClick={copy}
            className="raised touch rounded-xl p-3 text-center font-semibold"
          >
            {words.copyLink}
          </button>
        </>
      ) : (
        <>
          {until && (
            <p className="font-semibold">
              {words.linkOpenUntil(showDayAndTime(until, language))}
            </p>
          )}
          <button
            onClick={invite}
            disabled={busy}
            className="go touch rounded-xl p-3 text-center font-semibold"
          >
            {busy ? <Busy>{words.opening}</Busy> : words.makeLink}
          </button>
        </>
      )}
    </section>
  );
}

function Discount({ percent }: { percent: number }) {
  const words = useWords();
  const { id } = useShop();
  const [typed, setTyped] = useState(String(percent));
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!/^\d{1,3}$/.test(typed.trim()) || Number(typed) > 100) {
      return setProblem(words.percentWrong);
    }
    setProblem('');
    setBusy(true);
    const outcome = await setStaffDiscountAction(id, Number(typed)).catch(
      () => 'notSaved' as const,
    );
    setBusy(false);
    if (outcome === 'saved') toast(words.saved);
    else setProblem(words.notSaved);
  }

  return (
    <form onSubmit={submit} noValidate className={cardClass}>
      <Field
        label={words.staffDiscount}
        help={words.staffDiscountHelp}
        value={typed}
        onChange={setTyped}
        problem={problem}
        inputMode="numeric"
        autoComplete="off"
      />
      <button
        disabled={busy}
        className="raised touch rounded-xl p-3 text-center font-semibold"
      >
        {busy ? <Busy>{words.saving}</Busy> : words.save}
      </button>
    </form>
  );
}
