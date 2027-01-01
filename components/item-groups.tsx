'use client';

import { useState } from 'react';
import { isLow, type Item, type OwnerItem } from '../lib/item';
import { useWords } from '../lib/words';

// A category is the owner's own word, so it gets a sign in front that "loose" does not have.
const all = '';
const low = 'low';
const loose = 'loose';
const key = (category: string) => `=${category}`;

const isShort = (item: Item | OwnerItem) =>
  'countsStock' in item && isLow(item);
const isLoose = (item: Item) => item.unit !== 'piece';

/** The groups to choose from: all items, what is low (only the owner), the loose ones, and each category that is in use. */
export function useItemGroups(items: (Item | OwnerItem)[], isLowFirst = false) {
  const [chosen, setChosen] = useState(isLowFirst ? low : all);
  const categories = [
    // A copy on a phone can be from before there were categories.
    ...new Set(items.flatMap((item) => item.category ?? [])),
  ].sort((a, b) => a.localeCompare(b));
  const hasLoose = items.some(isLoose) && !items.every(isLoose);
  const isOwners = items.some((item) => 'countsStock' in item);
  const groups = [
    all,
    ...(isOwners ? [low] : []),
    ...(hasLoose ? [loose] : []),
    ...categories.map(key),
  ];
  // The last item of a category can leave it.
  const group = groups.includes(chosen) ? chosen : all;
  return {
    groups,
    group,
    setGroup: setChosen,
    lowCount: items.filter(isShort).length,
    isIn: (item: Item | OwnerItem) =>
      group === all ||
      (group === low && isShort(item)) ||
      (group === loose ? isLoose(item) : key(item.category ?? '') === group),
  };
}

/** One row that slides sideways. With nothing to choose from, it is not there. */
export function GroupChips({
  groups,
  group,
  setGroup,
  lowCount,
  className = '',
}: Pick<
  ReturnType<typeof useItemGroups>,
  'groups' | 'group' | 'setGroup' | 'lowCount'
> & {
  className?: string;
}) {
  const words = useWords();
  if (groups.length < 2) return null;
  return (
    <div
      role="group"
      aria-label={words.category}
      className={`flex shrink-0 gap-2 overflow-x-auto py-1 [scrollbar-width:none] ${className}`}
    >
      {groups.map((one) => (
        <button
          key={one}
          type="button"
          aria-pressed={group === one}
          onClick={() => setGroup(one)}
          className="chip touch h-10 shrink-0 rounded-xl px-3.5 font-semibold whitespace-nowrap"
        >
          {one === all
            ? words.allItems
            : one === low
              ? `${words.lowStock} ${lowCount}`
              : one === loose
                ? words.loose
                : one.slice(1)}
        </button>
      ))}
    </div>
  );
}
