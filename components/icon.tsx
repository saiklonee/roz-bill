import { iconShapes, type IconName } from '../lib/icon-shapes';

/** A line icon in the colour of the text around it. Always next to words or a label, so screen readers skip it. */
export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d={iconShapes[name]} />
    </svg>
  );
}
