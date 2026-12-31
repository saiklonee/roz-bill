'use client';

import { useId, type ComponentProps } from 'react';

/** A label, an input, and under it the help and the problem. */
export function Field({
  label,
  help,
  problem,
  onChange,
  ...input
}: {
  label: string;
  help?: string;
  problem?: string;
  onChange: (value: string) => void;
} & Omit<ComponentProps<'input'>, 'onChange'>) {
  const id = useId();
  return (
    <div>
      <label className="block">
        <span className="font-[550]">{label}</span>
        <input
          {...input}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={!!problem}
          aria-describedby={`${id}help ${id}problem`}
          className="field touch mt-2 h-12 w-full rounded-xl px-3.5 text-base"
        />
      </label>
      <p id={`${id}help`} className="mt-2 text-muted empty:hidden">
        {help}
      </p>
      <p
        id={`${id}problem`}
        role="alert"
        className="mt-2 font-semibold empty:hidden"
      >
        {problem}
      </p>
    </div>
  );
}

/** For money and quantities: the number keys of the phone, with a point. */
export const numberInput = {
  inputMode: 'decimal',
  autoComplete: 'off',
} as const;
