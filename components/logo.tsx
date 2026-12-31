/** A shop shutter that is half open. The same drawing is in app/icon.svg. */
export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <span className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-[#0e61db]">
        <svg
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="none"
          stroke="#fff"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M3 17.5V3.5h14v14M3 7.2h14M3 10.6h14M6.5 14h7" />
        </svg>
      </span>
      <span className="big text-[17px] small:sr-only">RozBill</span>
    </span>
  );
}
