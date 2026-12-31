'use client';

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { panelClass, ShopSwitcher, useShop } from './shop-frame';

/** The front of the shop: its painted name, and below it the place where the shutter runs. */
function ShopFront({ children }: { children: ReactNode }) {
  const shop = useShop();
  return (
    <main className={`${panelClass} overflow-hidden`}>
      {shop.shops.length > 1 && (
        <header className="flex px-4 py-3 lg:hidden">
          <ShopSwitcher plain />
        </header>
      )}
      <h1 className="shop-board relative z-10 px-5 pt-[max(20px,env(safe-area-inset-top))] pb-4 text-center text-4xl leading-tight break-words shadow-lg lg:text-6xl">
        {shop.name}
      </h1>
      <div className="relative min-h-0 flex-1 overflow-hidden">{children}</div>
    </main>
  );
}

const cardClass =
  'floating mx-auto my-auto w-full max-w-[380px] rounded-2xl p-5';

/**
 * A closed shutter that slides up, with a finger, with the mouse, or with the button on it.
 * What is behind it can not be reached before that.
 */
export function ShutterUp({
  sign,
  button,
  children,
}: {
  /** What is on the shutter. */
  sign: ReactNode;
  button: string;
  /** What is behind it. */
  children: ReactNode;
}) {
  const [isUp, setUp] = useState(false);
  /** How far it is pulled up now, in pixels. */
  const [pulled, setPulled] = useState(0);
  const from = useRef<number>(undefined);
  const behind = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // The button is gone, so the focus goes to the first thing behind the shutter.
    if (isUp)
      behind.current?.querySelector<HTMLElement>('a, button, input')?.focus();
  }, [isUp]);

  function onDown(event: PointerEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest('button')) return;
    from.current = event.clientY;
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function onMove(event: PointerEvent<HTMLDivElement>) {
    if (from.current === undefined) return;
    setPulled(Math.max(0, from.current - event.clientY));
  }
  function onUp(event: PointerEvent<HTMLDivElement>) {
    if (from.current === undefined) return;
    from.current = undefined;
    // A quarter of the way is enough. Less than that, and it falls down again.
    if (pulled > event.currentTarget.offsetHeight / 4) setUp(true);
    setPulled(0);
  }

  return (
    <ShopFront>
      <div
        ref={behind}
        inert={!isUp}
        className="flex h-full overflow-y-auto p-4"
      >
        <div className={cardClass}>{children}</div>
      </div>
      <div
        inert={isUp}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        style={{
          transform: isUp ? 'translateY(-101%)' : `translateY(${-pulled}px)`,
        }}
        className={`shutter absolute inset-0 flex cursor-grab touch-none flex-col p-4 select-none active:cursor-grabbing ${pulled ? '' : 'transition-transform duration-500 ease-out motion-reduce:transition-none'}`}
      >
        <div className={`${cardClass} text-center`}>
          {sign}
          <button
            type="button"
            onClick={() => setUp(true)}
            className="go touch mt-5 w-full rounded-xl p-3.5 font-semibold"
          >
            {button}
          </button>
        </div>
        {/* The handle of the shutter. */}
        <span
          aria-hidden="true"
          className="mx-auto h-2.5 w-28 shrink-0 rounded-full bg-[#3d4443] shadow-[0_1px_0_rgb(255_255_255/0.4)]"
        />
      </div>
    </ShopFront>
  );
}

/** The shutter comes down, with the day written on it. */
export function ShutterDown({ children }: { children: ReactNode }) {
  return (
    <ShopFront>
      <div className="shutter shutter-down flex h-full overflow-y-auto p-4">
        <div className={cardClass}>{children}</div>
      </div>
    </ShopFront>
  );
}
