'use client';

import { setTheme, useTheme } from '../lib/theme';
import { useWords } from '../lib/words';

/** Says which theme is on. A tap changes it. */
export function ThemeButton() {
  const words = useWords();
  const theme = useTheme();
  const name = words[theme];
  return (
    <button
      type="button"
      onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
      aria-label={`${words.theme}: ${name}`}
      className="raised touch h-11 rounded-[11px] px-3.5 text-[14px] font-semibold lg:h-9 lg:rounded-[10px] lg:text-[13px] small:px-2"
    >
      {name}
    </button>
  );
}
