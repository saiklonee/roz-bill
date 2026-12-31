'use client';

import {
  useId,
  useLayoutEffect,
  useRef,
  type MouseEvent,
  type ReactNode,
} from 'react';

/** The dark part around a window belongs to the window, so compare the place of the click. */
function isOutside(event: MouseEvent<HTMLDialogElement>) {
  const { left, right, top, bottom } =
    event.currentTarget.getBoundingClientRect();
  return (
    event.target === event.currentTarget &&
    (event.clientX < left ||
      event.clientX > right ||
      event.clientY < top ||
      event.clientY > bottom)
  );
}

/**
 * A window over the page. The browser keeps the focus inside, and gives it back.
 * Escape and a click next to the window close it.
 */
export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  // Selecting text and letting go outside must not close the window.
  const pressedOutside = useRef(false);
  const titleId = useId();
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onMouseDown={(event) => {
        pressedOutside.current = isOutside(event);
      }}
      onClick={(event) => {
        if (pressedOutside.current && isOutside(event)) onClose();
      }}
      className="window floating m-auto max-h-[calc(100dvh-24px)] w-[460px] max-w-[calc(100vw-24px)] overflow-y-auto rounded-2xl p-6 text-ink backdrop:bg-black/60"
    >
      <h2 id={titleId} className="big mb-5 text-[22px] leading-tight">
        {title}
      </h2>
      {children}
    </dialog>
  );
}
