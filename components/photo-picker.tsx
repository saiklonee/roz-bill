'use client';

import { useId, useState, type ReactNode } from 'react';
import { sendPhoto } from '../lib/photo';
import { useWords } from '../lib/words';
import { Busy } from './busy';
import { Icon } from './icon';

/** Shows the picture of now, and lets a person take, choose or remove a photo. */
export function PhotoPicker({
  label,
  shopId,
  photoId,
  onChange,
  children,
}: {
  label: string;
  shopId: string;
  photoId: string | null;
  onChange: (photoId: string | null) => void;
  /** How it looks now. */
  children?: ReactNode;
}) {
  const words = useWords();
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  async function choose(file: File | undefined) {
    if (!file) return;
    if (shopId === 'demo') return setProblem(words.demoOnly);
    setProblem('');
    setBusy(true);
    await sendPhoto(shopId, file).then(onChange, () =>
      setProblem(words.photoFailed),
    );
    setBusy(false);
  }

  return (
    <div role="group" aria-labelledby={id}>
      <p id={id} className="mb-2 font-[550]">
        {label}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        {children}
        <label className="raised touch flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-3.5 font-semibold has-focus-visible:outline-2 has-focus-visible:outline-accent">
          {busy ? (
            <Busy>{words.saving}</Busy>
          ) : (
            <>
              <Icon name="camera" />
              {words.takePhoto}
            </>
          )}
          {/* Without "capture", a phone offers both the camera and the photos. */}
          <input
            type="file"
            accept="image/*"
            disabled={busy}
            className="sr-only"
            onChange={(event) => {
              void choose(event.target.files?.[0]);
              // So that the same file can be chosen again.
              event.target.value = '';
            }}
          />
        </label>
        {photoId && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="quiet touch min-h-11 rounded-xl px-3 text-muted"
          >
            {words.removePhoto}
          </button>
        )}
      </div>
      <p role="alert" className="mt-2 font-semibold empty:hidden">
        {problem}
      </p>
    </div>
  );
}
