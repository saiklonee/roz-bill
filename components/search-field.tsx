'use client';

import { useWords } from '../lib/words';
import { Icon } from './icon';

export function SearchField({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  /** "Find an item" when it is left out. */
  label?: string;
}) {
  const words = useWords();
  const name = label ?? words.findItem;
  return (
    <label className="raised flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-xl px-3.5 text-muted has-focus-visible:outline-2 has-focus-visible:outline-accent">
      <Icon name="search" />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={name}
        placeholder={name}
        className="h-11 min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-muted lg:text-[15px]"
      />
    </label>
  );
}
