'use client';

import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const read = () => document.documentElement.dataset.theme as Theme;

export const useTheme = () =>
  useSyncExternalStore<Theme>(subscribe, read, () => 'dark');

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem('theme', theme);
  } catch {
    // Private windows can refuse this. The choice then lasts until a reload.
  }
  listeners.forEach((listener) => listener());
}
