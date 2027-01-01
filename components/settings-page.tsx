'use client';

import { useState, type FormEvent } from 'react';
import {
  saveProfileAction,
  saveShopAction,
} from '../app/shop/[shopId]/actions';
import { cleanPhone } from '../lib/new-shop';
import { photoUrl } from '../lib/photo';
import {
  profileSchema,
  shopSettingsSchema,
  type Profile,
  type ShopSettings,
} from '../lib/settings';
import { useWords } from '../lib/words';
import { Avatar } from './avatar';
import { Busy } from './busy';
import { Choices } from './choices';
import { Field } from './field';
import { Page } from './page';
import { PhotoPicker } from './photo-picker';
import { ShopData } from './shop-data';
import { useShop } from './shop-frame';

export function SettingsPage({
  settings,
  profile,
}: {
  /** Only for the owner. */
  settings?: ShopSettings;
  profile: Profile;
}) {
  const words = useWords();
  const { id } = useShop();
  return (
    <Page
      title={settings ? words.settings : words.you}
      back={`/shop/${id}/more`}
    >
      <div className="grid max-w-xl items-start gap-5 lg:max-w-none lg:grid-cols-2">
        {settings && <ShopForm settings={settings} />}
        <ProfileForm profile={profile} hasTitle={!!settings} />
        {settings && <ShopData />}
      </div>
    </Page>
  );
}

const cardClass = 'card grid gap-4 rounded-2xl p-4 lg:p-5';

/** Loads the page again after saving: the name, photo and language are everywhere. */
function useSave() {
  const words = useWords();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  async function save(work: () => Promise<string>) {
    setProblem('');
    setBusy(true);
    if ((await work().catch(() => 'notSaved')) === 'saved') {
      return window.location.reload();
    }
    setBusy(false);
    setProblem(words.notSaved);
  }
  const button = (
    <>
      <p role="alert" className="font-semibold empty:hidden">
        {problem}
      </p>
      <button
        disabled={busy}
        className="second touch h-12 rounded-xl text-center font-semibold"
      >
        {busy ? <Busy>{words.saving}</Busy> : words.save}
      </button>
    </>
  );
  return { save, button };
}

function ShopForm({ settings }: { settings: ShopSettings }) {
  const words = useWords();
  const shop = useShop();
  const { save, button } = useSave();
  const [form, setForm] = useState(settings);
  const [wrong, setWrong] = useState<string>();
  const change = (changes: Partial<ShopSettings>) =>
    setForm((before) => ({ ...before, ...changes }));

  function submit(event: FormEvent) {
    event.preventDefault();
    const checked = shopSettingsSchema.safeParse({
      ...form,
      phone: cleanPhone(form.phone),
    });
    setWrong(checked.error?.issues[0]?.path.join());
    if (checked.success) {
      void save(() => saveShopAction(shop.id, checked.data));
    }
  }

  return (
    <form onSubmit={submit} noValidate className={cardClass}>
      <PhotoPicker
        label={words.shopLogo}
        shopId={shop.id}
        photoId={form.photoId}
        onChange={(photoId) => change({ photoId })}
      >
        <Avatar
          of="shop"
          name={form.name}
          photo={photoUrl(shop.id, form.photoId)}
          className="size-16"
        />
      </PhotoPicker>
      <Field
        label={words.shopName}
        value={form.name}
        onChange={(name) => change({ name })}
        problem={wrong === 'name' ? words.nameMissing : ''}
        maxLength={60}
      />
      <Field
        label={words.phoneNumber}
        help={words.phoneHelp}
        value={form.phone}
        onChange={(phone) => change({ phone })}
        problem={wrong === 'phone' ? words.phoneWrong : ''}
        type="tel"
      />
      <Field
        label={words.upiId}
        value={form.upiId}
        onChange={(upiId) => change({ upiId })}
        problem={wrong === 'upiId' ? words.upiWrong : ''}
        inputMode="email"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
      />
      {button}
    </form>
  );
}

function ProfileForm({
  profile,
  hasTitle,
}: {
  profile: Profile;
  hasTitle: boolean;
}) {
  const words = useWords();
  const shop = useShop();
  const { save, button } = useSave();
  const [form, setForm] = useState(profile);
  const [isWrong, setWrong] = useState(false);
  const change = (changes: Partial<Profile>) =>
    setForm((before) => ({ ...before, ...changes }));

  function submit(event: FormEvent) {
    event.preventDefault();
    const checked = profileSchema.safeParse(form);
    setWrong(!checked.success);
    if (checked.success) {
      void save(() => saveProfileAction(shop.id, checked.data));
    }
  }

  return (
    <form onSubmit={submit} noValidate className={cardClass}>
      {hasTitle && <h2 className="big text-lg">{words.you}</h2>}
      <PhotoPicker
        label={words.yourPhoto}
        shopId={shop.id}
        photoId={form.photoId}
        onChange={(photoId) => change({ photoId })}
      >
        <Avatar
          of="person"
          name={form.name}
          photo={photoUrl(shop.id, form.photoId)}
          className="size-16"
        />
      </PhotoPicker>
      <Field
        label={words.yourName}
        value={form.name}
        onChange={(name) => change({ name })}
        problem={isWrong ? words.yourNameMissing : ''}
        maxLength={60}
      />
      <Choices
        label={words.language}
        choices={[
          { value: 'en', name: 'English' },
          { value: 'hi', name: 'हिन्दी' },
        ]}
        value={form.language}
        onChange={(language) => change({ language })}
      />
      {button}
    </form>
  );
}
