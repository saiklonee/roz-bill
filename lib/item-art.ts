// The drawings of the items, from docs/reference/design. Each one is a few shapes on a square of 48.
export const itemArt = {
  flour: [
    { d: 'M12 14L15 8H33L36 14V41H12Z', f: '#d9a441' },
    { d: 'M17 21H31V33H17Z', f: '#fff4d6' },
    { d: 'M12 14H36', f: 'none' },
  ],
  biscuit: [
    { d: 'M11 16H37V33H11Z', f: '#f0b429' },
    { d: 'M11 16L5 13V36L11 33Z', f: '#d9981a' },
    { d: 'M37 16L43 13V36L37 33Z', f: '#d9981a' },
    { d: 'M24 19A5.5 5.5 0 1 0 24.01 19Z', f: '#fff1cc' },
  ],
  milk: [
    { d: 'M13 9H35L37 40H11Z', f: '#ffffff' },
    { d: 'M12 27C18 23 26 31 36 25L37 40H11Z', f: '#4b8fe0' },
    { d: 'M13 9H35L35.3 13H12.7Z', f: '#4b8fe0' },
  ],
  sugar: [
    { d: 'M12 20C16 9 32 9 36 20C30 25 18 25 12 20Z', f: '#ffffff' },
    {
      d: 'M12 20C7 28 8 41 14 42H34C40 41 41 28 36 20C30 25 18 25 12 20Z',
      f: '#b98b5a',
    },
  ],
  dal: [
    { d: 'M12 20C16 9 32 9 36 20C30 25 18 25 12 20Z', f: '#f2b632' },
    {
      d: 'M12 20C7 28 8 41 14 42H34C40 41 41 28 36 20C30 25 18 25 12 20Z',
      f: '#b98b5a',
    },
  ],
  soap: [
    { d: 'M7 20L14 13H41L34 20Z', f: '#f3a3c0' },
    { d: 'M7 20H34V35H7Z', f: '#dc5f8e' },
    { d: 'M34 20L41 13V28L34 35Z', f: '#b94672' },
    { d: 'M13 24H28V31H13Z', f: '#ffe3ee' },
  ],
  oil: [
    {
      d: 'M20 9H28V13C34 16 35 19 35 23V42H13V23C13 19 14 16 20 13Z',
      f: '#f4c542',
    },
    { d: 'M19 5H29V10H19Z', f: '#d4452f' },
    { d: 'M13 25H35V36H13Z', f: '#fff8e0' },
  ],
  egg: [
    { d: 'M8 27C8 14 21 14 21 27Z', f: '#fff6e6' },
    { d: 'M27 27C27 14 40 14 40 27Z', f: '#fff6e6' },
    { d: 'M17 27C17 11 31 11 31 27Z', f: '#ffffff' },
    { d: 'M6 27H42L39 37H9Z', f: '#8d9a96' },
  ],
  bread: [
    {
      d: 'M9 18C9 9 39 9 39 18C39 21 37 22 37 23V38H11V23C11 22 9 21 9 18Z',
      f: '#c98442',
    },
    {
      d: 'M14 18C14 13 34 13 34 18C34 21 32.5 21 32.5 23V34H15.5V23C15.5 21 14 21 14 18Z',
      f: '#f6dcae',
    },
  ],
  tea: [
    { d: 'M13 9H35V40H13Z', f: '#2f7d55' },
    { d: 'M24 16C31 20 30 29 24 33C18 29 17 20 24 16Z', f: '#cdeab8' },
    { d: 'M13 9H35V13H13Z', f: '#1f5f3f' },
  ],
  chips: [
    { d: 'M13 7H35L33 13L36 36L35 42H13L12 36L15 13Z', f: '#d4452f' },
    { d: 'M24 18A7 7 0 1 0 24.01 18Z', f: '#ffd86b' },
  ],
  powder: [
    { d: 'M11 9H37V41H11Z', f: '#2f6fc4' },
    { d: 'M11 26L37 17V31L11 40Z', f: '#ffffff' },
  ],
  shampoo: [
    {
      d: 'M17 17H31C34 19 35 22 35 25V42H13V25C13 22 14 19 17 17Z',
      f: '#7a5cc7',
    },
    { d: 'M20 10H28V17H20Z', f: '#ffffff' },
    { d: 'M15 6H28V10H20Z', f: '#ffffff' },
    { d: 'M17 26H31V36H17Z', f: '#efe9ff' },
  ],
  bottle: [
    {
      d: 'M20 11H28V16C32 18 33 21 33 24V42H15V24C15 21 16 18 20 16Z',
      f: '#8a3b1c',
    },
    { d: 'M19 6H29V11H19Z', f: '#d4452f' },
    { d: 'M15 26H33V35H15Z', f: '#fff8e0' },
  ],
  vegetable: [
    {
      d: 'M24 15C36 11 42 20 39 30C37 38 30 42 24 40C18 42 11 38 9 30C6 20 12 11 24 15Z',
      f: '#dd4b39',
    },
    { d: 'M24 15L16 11L22 11L24 6L27 11L33 11Z', f: '#3d8b4f' },
  ],
  sweets: [
    { d: 'M15 17L5 11V37L15 31Z', f: '#f6a5c0' },
    { d: 'M33 17L43 11V37L33 31Z', f: '#f6a5c0' },
    { d: 'M24 13A11 11 0 1 0 24.01 13Z', f: '#dc5f8e' },
    { d: 'M18 21C22 18 27 18 30 21', f: 'none' },
  ],
  stationery: [
    { d: 'M11 8H33V41H11Z', f: '#2f6fc4' },
    { d: 'M15 13H29V21H15Z', f: '#ffffff' },
    { d: 'M37 10H42V34L39.5 40L37 34Z', f: '#f0b429' },
  ],
  medicine: [
    { d: 'M8 14H40V38H8Z', f: '#ffffff' },
    { d: 'M8 14H40V19H8Z', f: '#2f8f83' },
    { d: 'M22 22H26V26H30V30H26V34H22V30H18V26H22Z', f: '#d4452f' },
  ],
  box: [
    { d: 'M8 18L24 25V43L8 36Z', f: '#c99a63' },
    { d: 'M40 18L24 25V43L40 36Z', f: '#ad7f4b' },
    { d: 'M8 18L24 11L40 18L24 25Z', f: '#e2bd8c' },
  ],
} satisfies Record<string, { d: string; f: string }[]>;

export type ItemPicture = keyof typeof itemArt;
export const itemPictures = Object.keys(itemArt) as ItemPicture[];

/** The shape that takes the colour the owner picks. Where it is not the first one, it is here. */
export const colouredShape: Partial<Record<ItemPicture, number>> = {
  milk: 1,
  sugar: 1,
  dal: 1,
  egg: 3,
  oil: 1,
  sweets: 2,
  medicine: 1,
};

/** "own" leaves the drawing as it is. */
export const itemColours = {
  own: undefined,
  blue: '#2f6fc4',
  green: '#2f7d55',
  red: '#d4452f',
  yellow: '#f0b429',
  pink: '#dc5f8e',
  violet: '#7a5cc7',
  brown: '#a8743f',
  grey: '#8d9a96',
} as const;
export type ItemColour = keyof typeof itemColours;
export const itemColourNames = Object.keys(itemColours) as ItemColour[];
