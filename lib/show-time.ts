import type { Language } from './words/language.ts';

const show = (
  value: string,
  language: Language,
  options: Intl.DateTimeFormatOptions,
) =>
  new Intl.DateTimeFormat(`${language}-IN`, {
    timeZone: 'Asia/Kolkata',
    ...options,
  })
    .format(new Date(value))
    // Browsers and Node do not agree on which space to use here.
    .replace(/\s/g, ' ');

/** "6:42 pm" */
export const showTime = (moment: string, language: Language) =>
  show(moment, language, {
    hour: 'numeric',
    minute: '2-digit',
    hourCycle: 'h12',
  });

/** "31 December", or "Thursday, 31 December". The day is a date such as 2026-12-31. */
export const showDay = (day: string, language: Language, weekday = false) =>
  show(`${day}T12:00:00+05:30`, language, {
    day: 'numeric',
    month: 'long',
    ...(weekday && { weekday: 'long' }),
  });

/** "2 January, 6:42 pm" */
export const showDayAndTime = (moment: string, language: Language) =>
  `${show(moment, language, { day: 'numeric', month: 'long' })}, ${showTime(moment, language)}`;
