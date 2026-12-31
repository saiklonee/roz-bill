'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { en, type Words } from './en.ts';
import { hi } from './hi.ts';
import type { Language } from './language.ts';

const languages = { en, hi };
const LanguageContext = createContext<Language>('en');

/** Every component below it speaks this language. */
export function WordsProvider({
  language,
  children,
}: {
  language: Language;
  children: ReactNode;
}) {
  return (
    <LanguageContext value={language}>
      <div lang={language} className="contents">
        {children}
      </div>
    </LanguageContext>
  );
}

export const useLanguage = () => useContext(LanguageContext);
export const useWords = () => languages[useLanguage()];
export type { Words };
