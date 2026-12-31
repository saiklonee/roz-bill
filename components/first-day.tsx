'use client';

import {
  useState,
  useSyncExternalStore,
  type FormEvent,
  type ReactNode,
} from 'react';
import { saveShop } from '../app/start/save-shop';
import { cleanPhone, newShopSchema, shopKinds } from '../lib/new-shop';
import type { NewShop } from '../lib/new-shop';
import { useLanguage, useWords, WordsProvider } from '../lib/words';
import { languageCookie, type Language } from '../lib/words/language';
import { Busy } from './busy';
import { Front } from './front';
import { LogOut } from './log-out';

const steps = ['language', 'name', 'kind', 'phone', 'upi'] as const;

/** What is filled in so far. It stays on the phone, so people can stop and come back. */
interface Draft extends Omit<NewShop, 'kind'> {
  kind?: NewShop['kind'];
  step: number;
}

function readDraft(key: string, language: Language): Draft {
  const saved = localStorage.getItem(key);
  if (saved) return JSON.parse(saved);
  return {
    // Made here and not on the server: pressing "Create shop" twice makes one shop.
    id: crypto.randomUUID(),
    deviceId: crypto.randomUUID(),
    language,
    name: '',
    phone: '',
    upiId: '',
    step: 0,
  };
}

/** Steps 3, 4 and 7 of the first day: one question per screen, and then "ready". */
export function FirstDay({ personId }: { personId: string }) {
  // The draft is only on the phone, so the server can not show the right step.
  const onPhone = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  return onPhone ? <Questions draftKey={`new-shop:${personId}`} /> : null;
}

function Questions({ draftKey }: { draftKey: string }) {
  const startLanguage = useLanguage();
  const [draft, setDraft] = useState(() => readDraft(draftKey, startLanguage));
  const [ready, setReady] = useState(false);

  function change(changes: Partial<Draft>) {
    const next = { ...draft, ...changes };
    setDraft(next);
    localStorage.setItem(draftKey, JSON.stringify(next));
    if (changes.language) {
      document.cookie = `${languageCookie}=${changes.language}; path=/; max-age=31536000; samesite=lax`;
    }
  }

  function done() {
    // The bills of this phone will need its id. See "devices" in the database.
    localStorage.setItem(`device:${draft.id}`, draft.deviceId);
    localStorage.removeItem(draftKey);
    setReady(true);
  }

  return (
    <WordsProvider language={draft.language}>
      {ready ? (
        <Ready shopId={draft.id} />
      ) : (
        // "key": every question starts fresh, without the message of the last one.
        <Question key={draft.step} draft={draft} change={change} done={done} />
      )}
    </WordsProvider>
  );
}

function Question({
  draft,
  change,
  done,
}: {
  draft: Draft;
  change: (changes: Partial<Draft>) => void;
  done: () => void;
}) {
  const words = useWords();
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const step = steps[draft.step]!;
  const next = (changes: Partial<Draft>) =>
    change({ ...changes, step: draft.step + 1 });

  async function submit(event: FormEvent) {
    event.preventDefault();
    const { name, phone, upiId } = newShopSchema.shape;
    if (step === 'name') {
      if (name.safeParse(draft.name).success) next({});
      else setProblem(words.nameMissing);
    } else if (step === 'phone') {
      const clean = cleanPhone(draft.phone);
      if (phone.safeParse(clean).success) next({ phone: clean });
      else setProblem(words.phoneWrong);
    } else if (!upiId.safeParse(draft.upiId).success) {
      setProblem(words.upiWrong);
    } else {
      setProblem('');
      setBusy(true);
      if (await saveShop(draft).catch(() => false)) return done();
      setBusy(false);
      setProblem(words.createFailed);
    }
  }

  const question = {
    language: {
      title: words.languageTitle,
      body: (
        <Answers
          answers={[
            { value: 'en', name: 'English' },
            { value: 'hi', name: 'हिन्दी' },
          ]}
          chosen={draft.language}
          choose={(language) => next({ language })}
        />
      ),
    },
    name: {
      title: words.nameTitle,
      body: (
        <Field
          label={words.shopName}
          value={draft.name}
          onChange={(name) => change({ name })}
          problem={problem}
          maxLength={60}
          autoComplete="organization"
        />
      ),
    },
    kind: {
      title: words.kindTitle,
      body: (
        <Answers
          answers={shopKinds.map((kind) => ({
            value: kind,
            name: words.kinds[kind],
          }))}
          chosen={draft.kind}
          choose={(kind) => next({ kind })}
        />
      ),
    },
    phone: {
      title: words.phoneTitle,
      body: (
        <Field
          label={words.phoneNumber}
          help={words.phoneHelp}
          value={draft.phone}
          onChange={(phone) => change({ phone })}
          problem={problem}
          type="tel"
          autoComplete="tel"
        />
      ),
    },
    upi: {
      title: words.upiTitle,
      body: (
        <Field
          label={words.upiId}
          help={words.upiHelp}
          value={draft.upiId}
          onChange={(upiId) => change({ upiId })}
          problem={problem}
          inputMode="email"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
        />
      ),
    },
  }[step];

  return (
    <Front title={question.title} above={<Progress now={draft.step + 1} />}>
      <form onSubmit={submit} noValidate className="mt-6">
        {question.body}
        {step !== 'language' && step !== 'kind' && (
          <button
            disabled={busy}
            className="go touch mt-6 w-full rounded-xl p-3 font-semibold"
          >
            {busy ? (
              <Busy>{words.creating}</Busy>
            ) : step === 'upi' ? (
              words.createShop
            ) : (
              words.next
            )}
          </button>
        )}
      </form>
      <div className="mt-3 grid">
        {draft.step === 0 ? (
          <LogOut className="quiet mt-6 text-muted" />
        ) : (
          <button
            onClick={() => change({ step: draft.step - 1 })}
            disabled={busy}
            className="quiet touch rounded-xl p-3 text-center font-semibold"
          >
            {words.back}
          </button>
        )}
      </div>
    </Front>
  );
}

function Progress({ now }: { now: number }) {
  const words = useWords();
  return (
    <div
      role="progressbar"
      aria-label={words.step(now, steps.length)}
      aria-valuemin={0}
      aria-valuemax={steps.length}
      aria-valuenow={now}
      className="mt-5 h-1 overflow-hidden rounded-full bg-line"
    >
      <div
        className="h-full rounded-full bg-accent"
        style={{ width: `${(now / steps.length) * 100}%` }}
      />
    </div>
  );
}

/** Large buttons. One tap answers the question and goes on. */
function Answers<Value extends string>({
  answers,
  chosen,
  choose,
}: {
  answers: { value: Value; name: string }[];
  chosen: Value | undefined;
  choose: (value: Value) => void;
}) {
  return (
    <div className="grid gap-3">
      {answers.map(({ value, name }) => (
        <button
          key={value}
          type="button"
          aria-pressed={value === chosen}
          onClick={() => choose(value)}
          className="raised touch rounded-xl px-4 py-3.5 text-left font-semibold aria-pressed:outline-2 aria-pressed:outline-accent"
        >
          {name}
        </button>
      ))}
    </div>
  );
}

function Field({
  label,
  help,
  problem,
  onChange,
  ...input
}: {
  label: string;
  help?: string;
  problem: string;
  onChange: (value: string) => void;
} & Omit<React.ComponentProps<'input'>, 'onChange'>): ReactNode {
  return (
    <>
      <label className="block">
        <span className="font-[550]">{label}</span>
        <input
          {...input}
          autoFocus
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={!!problem}
          aria-describedby="help problem"
          className="field touch mt-2 h-12 w-full rounded-xl px-3.5 text-base"
        />
      </label>
      <p id="help" className="mt-2 text-muted empty:hidden">
        {help}
      </p>
      <p id="problem" role="alert" className="mt-2 font-semibold empty:hidden">
        {problem}
      </p>
    </>
  );
}

function Ready({ shopId }: { shopId: string }) {
  const words = useWords();
  return (
    <Front title={words.readyTitle}>
      <p className="mt-3 text-muted">{words.readyText}</p>
      <ul className="mt-4 grid gap-2">
        <li>{words.readyIphone}</li>
        <li>{words.readyAndroid}</li>
      </ul>
      {/* Not a Link: the page loads again in the chosen language. */}
      <a
        href={`/shop/${shopId}`}
        className="go touch mt-6 block rounded-xl p-3 font-semibold"
      >
        {words.openMyShop}
      </a>
    </Front>
  );
}
