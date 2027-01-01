/**
 * A bill with a torn edge, like from a small printer. The same drawing is in app/icon.svg and in the
 * icons for the home screen. Blue, white and ₹ stay the same in the dark theme.
 */
export function Logo({ isBig = false }: { isBig?: boolean }) {
  return (
    <span
      className={`flex items-center ${isBig ? 'justify-center gap-3.5' : 'gap-2.5'}`}
    >
      <span
        className={`shrink-0 bg-linear-to-b from-[#2f7df0] to-[#0b55c4] ${isBig ? 'size-16 rounded-[18px]' : 'size-9 rounded-[10px]'}`}
      >
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <g transform="translate(-3.84 -5.52) scale(1.12)">
            <path
              d="M20 9h18l10 10v35l-4 -4-4 4-4 -4-4 4-4 -4-4 4-4 -4-4 4V13a4 4 0 0 1 4-4z"
              transform="translate(0 2)"
              fill="#062a66"
              opacity=".35"
            />
            <path
              d="M20 9h18l10 10v35l-4 -4-4 4-4 -4-4 4-4 -4-4 4-4 -4-4 4V13a4 4 0 0 1 4-4z"
              fill="#fff"
            />
            <path d="M38 9l10 10h-7a3 3 0 0 1-3-3z" fill="#b5cffa" />
            <path
              d="M25 17.500h11.500M25 23h11.500M25 17.500h3a5.5 5.5 0 0 1 0 11h-3l9 7.5"
              fill="none"
              stroke="#12305f"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M29 41.500h6M29 46.500h4"
              fill="none"
              stroke="#a9b6ca"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <path
              d="M41 41.500h2M40 46.500h3"
              fill="none"
              stroke="#12305f"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <circle cx="22.5" cy="41.5" r="1.9" fill="#f59a23" />
            <circle cx="22.5" cy="46.5" r="1.9" fill="#1fa567" />
          </g>
        </svg>
      </span>
      <span
        className={`big ${isBig ? 'text-[34px] leading-none' : 'text-[17px] small:sr-only'}`}
      >
        RozBill
      </span>
    </span>
  );
}
