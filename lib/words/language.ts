export type Language = 'en' | 'hi';

/** The cookie that keeps the choice, until a shop remembers it. */
export const languageCookie = 'language';

export const toLanguage = (value: string | undefined): Language =>
  value === 'hi' ? 'hi' : 'en';
