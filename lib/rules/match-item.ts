/** "PARLE-G  10/-" and "parle g 10" are the same name. Hindi vowel signs are marks, not letters. */
export const nameKey = (name: string) =>
  name
    .normalize('NFC')
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean)
    .join(' ');

/** "500 ml" says nothing about what it is: milk and oil both have it. */
const isSize = (word: string) =>
  /^(\d.*|k?gm?s?|ml|l|ltr|lit(re|er)s?|pcs?|ग्राम|किलो|किग्रा|लीटर|मिली)$/u.test(
    word,
  );
const nameWords = (key: string) =>
  new Set(key.split(' ').filter((word) => word && !isSize(word)));

export interface Match {
  itemId: string;
  /** Only alike. A person has to look at it. */
  isGuess: boolean;
}

/**
 * The item that a name on a supplier bill means: what the owner chose last time, or else the same
 * name, or else the item that shares the most words, without sizes. Nothing when only half of them fit:
 * toor dal is not moong dal.
 */
export function matchItem(
  name: string,
  items: { id: string; name: string }[],
  /** From the name key to the item that the owner chose before. */
  chosen: ReadonlyMap<string, string>,
): Match | undefined {
  const key = nameKey(name);
  const known =
    chosen.get(key) ?? items.find((item) => nameKey(item.name) === key)?.id;
  if (known) return { itemId: known, isGuess: false };

  const words = nameWords(key);
  let best = { score: 0, itemId: '' };
  for (const item of items) {
    const others = nameWords(nameKey(item.name));
    const shared = [...words].filter((word) => others.has(word)).length;
    const score = (2 * shared) / (words.size + others.size);
    if (score > best.score) best = { score, itemId: item.id };
  }
  return best.score > 0.5 ? { itemId: best.itemId, isGuess: true } : undefined;
}
