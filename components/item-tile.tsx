import {
  colouredShape,
  itemArt,
  itemColours,
  type ItemColour,
  type ItemPicture,
} from '../lib/item-art';

/** The photo or the small drawing of an item. People find the item by it before they read the name. */
export function ItemTile({
  picture,
  colour = 'own',
  photo,
  className,
}: {
  picture: ItemPicture;
  colour?: ItemColour;
  /** The address of a photo. It takes the place of the drawing. */
  photo?: string;
  /** The size and the round corners. */
  className: string;
}) {
  return (
    <span className={`item-tile block shrink-0 overflow-hidden ${className}`}>
      {photo ? (
        // Already small, and only for people of this shop, so next/image can not help here.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" className="size-full object-cover" />
      ) : (
        <svg
          viewBox="0 0 48 48"
          stroke="#101514"
          strokeOpacity=".6"
          strokeWidth="1.3"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {itemArt[picture].map((shape, index) => (
            <path
              key={shape.d}
              d={shape.d}
              fill={
                (index === (colouredShape[picture] ?? 0) &&
                  itemColours[colour]) ||
                shape.f
              }
            />
          ))}
        </svg>
      )}
    </span>
  );
}
