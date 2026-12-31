'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';

const chosenOne = '[aria-pressed="true"], [aria-current="page"]';

/**
 * A group of buttons where the raised background glides to the chosen one.
 * It looks for the button with aria-pressed="true", or for the link to this page.
 */
export function GlideGroup({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const group = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);

  const place = () => {
    const chosen = group.current!.querySelector<HTMLElement>(chosenOne);
    const { style } = pill.current!;
    style.visibility = chosen ? 'visible' : 'hidden';
    if (!chosen) return;
    style.translate = `${chosen.offsetLeft}px ${chosen.offsetTop}px`;
    style.width = `${chosen.offsetWidth}px`;
    style.height = `${chosen.offsetHeight}px`;
  };

  // After every render, because the chosen button may be another one.
  useLayoutEffect(place);

  // The buttons change size when the font arrives or the window changes.
  useLayoutEffect(() => {
    const observer = new ResizeObserver(place);
    observer.observe(group.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={group}
      role="group"
      aria-label={label}
      className="outlined relative inline-flex gap-0.5 rounded-[14px] bg-col p-1"
    >
      <span
        ref={pill}
        aria-hidden="true"
        className="raised invisible absolute top-0 left-0 rounded-[10px] transition-[translate,width] duration-200 motion-reduce:transition-none"
      />
      {children}
    </div>
  );
}
