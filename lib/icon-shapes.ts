// The lines of the icons, on a square of 24. From docs/reference/design and
// Lucide (lucide.dev), ISC licence: see components/lucide-license.txt.
export const iconShapes = {
  today: 'M3 9 4.5 4h15L21 9M4 9v11h16V9M3 9h18M9 20v-6h6v6',
  bill: 'M5 3v18l2.5-1.5L10 21l2-1.5L14 21l2.5-1.5L19 21V3zM9 8h6M9 12h6',
  items: 'm21 8-9-5-9 5v8l9 5 9-5zM3.3 8 12 13l8.7-5M12 13v8',
  udhaar: 'M4 5a2 2 0 0 1 2-2h14v18H6a2 2 0 0 1-2-2zM4 17h16M9 8h6',
  more: 'M4 7h16M4 12h16M4 17h16',
  closeShop:
    'M3 4h18M5 8h14M5 12h14M5 4v16M19 4v16M12 15v5m-2.5-2.5L12 20l2.5-2.5',
  upDown: 'm7 15 5 5 5-5M7 9l5-5 5 5',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M20 20l-4-4',
  scan: 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 9v6M12 9v6M16 9v6',
  cash: 'M3 6h18v12H3zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M6.5 12h.01M17.5 12h.01',
  upi: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2M14 20h2M20 18v2h-2',
  tick: 'm5 12.5 4.5 4.5L19 7.5',
  close: 'M6 6l12 12M18 6 6 18',
  back: 'm12 19-7-7 7-7M19 12H5',
} as const;

export type IconName = keyof typeof iconShapes;
