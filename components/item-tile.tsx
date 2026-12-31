import { itemArt, type ItemPicture } from '../lib/item-art';

/** The small drawing of an item. People find the item by it before they read the name. */
export function ItemTile({
  picture,
  className,
}: {
  picture: ItemPicture;
  /** The size and the round corners. */
  className: string;
}) {
  return (
    <span className={`item-tile block shrink-0 ${className}`}>
      <svg
        viewBox="0 0 48 48"
        stroke="#101514"
        strokeOpacity=".6"
        strokeWidth="1.3"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {itemArt[picture].map((shape) => (
          <path key={shape.d} d={shape.d} fill={shape.f} />
        ))}
      </svg>
    </span>
  );
}
