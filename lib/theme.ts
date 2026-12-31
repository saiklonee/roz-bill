'use client';

import { useSyncExternalStore } from 'react';

export const themeChoices = ['light', 'dark', 'system'] as const;
export type ThemeChoice = (typeof themeChoices)[number];

const listeners = new Set<() => void>();
const isLight = '(prefers-color-scheme: light)';

let choice: ThemeChoice | undefined;

function read(): ThemeChoice {
  if (!choice) {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem('theme');
    } catch {
      // Private windows can refuse this. Then the page follows the phone.
    }
    choice = saved === 'light' || saved === 'dark' ? saved : 'system';
  }
  return choice;
}

function show() {
  const now = read();
  document.documentElement.dataset.theme =
    now !== 'system' ? now : matchMedia(isLight).matches ? 'light' : 'dark';
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // The phone can go dark in the evening while the app is open.
  const phone = matchMedia(isLight);
  phone.addEventListener('change', show);
  return () => {
    listeners.delete(listener);
    phone.removeEventListener('change', show);
  };
}

export const useThemeChoice = () =>
  useSyncExternalStore<ThemeChoice>(subscribe, read, () => 'system');

export function setTheme(next: ThemeChoice) {
  choice = next;
  try {
    if (next === 'system') localStorage.removeItem('theme');
    else localStorage.setItem('theme', next);
  } catch {
    // The choice then lasts until a reload.
  }
  show();
  listeners.forEach((listener) => listener());
}
