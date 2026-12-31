'use client';

import { setTheme, themeChoices, useThemeChoice } from '../lib/theme';
import { useWords } from '../lib/words';
import { GlideGroup } from './glide-group';
import { Icon } from './icon';

/** Sun, moon, or the same as the phone. */
export function ThemeSwitch() {
  const words = useWords();
  const chosen = useThemeChoice();
  return (
    <GlideGroup label={words.theme}>
      {themeChoices.map((choice) => (
        <button
          key={choice}
          type="button"
          aria-pressed={choice === chosen}
          aria-label={words[choice]}
          title={words[choice]}
          onClick={() => setTheme(choice)}
          className="touch relative grid h-8 w-9 place-items-center rounded-[10px] text-muted aria-pressed:text-ink"
        >
          <Icon name={choice} />
        </button>
      ))}
    </GlideGroup>
  );
}
