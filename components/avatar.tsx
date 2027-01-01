/** "Ramesh Patil" becomes "RP". Array.from, because a Hindi letter or an emoji can be longer than one. */
const firstLetters = (name: string, count: number) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, count)
    .map((part) => Array.from(part)[0])
    .join('');

/** The photo of a shop (square) or a person (round), or the first letters of the name. */
export function Avatar({
  name,
  photo,
  of,
  className = 'size-[38px]',
}: {
  name: string;
  photo?: string;
  of: 'shop' | 'person' | 'customer';
  className?: string;
}) {
  const look = {
    shop: 'rounded-[10px] bg-[#1f6b4f] text-[17px] font-[640] text-white',
    person: 'rounded-full bg-[#2f6fc4] font-semibold text-white',
    // Quiet, because there are many of them under each other.
    customer: 'rounded-full bg-accent-bg text-[14px] font-semibold text-accent',
  }[of];
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center overflow-hidden ${look} ${className}`}
    >
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- see item-tile.tsx
        <img src={photo} alt="" className="size-full object-cover" />
      ) : (
        firstLetters(name, of === 'shop' ? 1 : 2)
      )}
    </span>
  );
}
