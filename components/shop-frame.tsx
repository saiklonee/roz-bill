'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { useWords } from '../lib/words';
import { Icon } from './icon';
import { Logo } from './logo';
import { Modal } from './modal';
import { ThemeButton } from './theme-button';
import { toast } from './toast';

export interface ShopView {
  id: string;
  name: string;
  /** The small text under the name, such as "Open since 7:12 am". */
  note: string;
  person: { name: string; role: 'owner' | 'staff' };
  /** Small numbers next to the pages, where they are known. */
  counts?: { items: number; udhaar: number };
  /** All shops of this person, to switch between them. */
  shops: { id: string; name: string }[];
}

const ShopContext = createContext<ShopView | null>(null);

/** The shop that is on the screen. */
export function useShop() {
  const shop = useContext(ShopContext);
  if (!shop) throw new Error('useShop only works inside ShopFrame');
  return shop;
}

const pages = [
  { key: 'today', path: '' },
  { key: 'bill', path: '/bill' },
  { key: 'items', path: '/items' },
  { key: 'udhaar', path: '/udhaar' },
  { key: 'more', path: '/more' },
] as const;

/** The sidebar on a computer, the five tabs on a phone, and the page. */
export function ShopFrame({
  shop,
  children,
}: {
  shop: ShopView;
  children: ReactNode;
}) {
  return (
    <ShopContext value={shop}>
      <div className="flex h-dvh flex-col lg:min-h-[600px] lg:flex-row lg:p-2">
        <Sidebar />
        {children}
        <Tabs />
      </div>
    </ShopContext>
  );
}

/** The page that is open now, and the address of the others. */
function usePages() {
  const words = useWords();
  const base = `/shop/${useShop().id}`;
  const path = usePathname();
  return pages.map((page) => ({
    key: page.key,
    href: base + page.path,
    name: words.pages[page.key],
    current: path === base + page.path ? ('page' as const) : undefined,
  }));
}

function Tabs() {
  const words = useWords();
  return (
    <nav
      aria-label={words.mainMenu}
      className="flex border-t border-line bg-canvas px-2 pt-1.5 pb-[max(12px,env(safe-area-inset-bottom))] lg:hidden"
    >
      {usePages().map((page) => (
        <Link
          key={page.key}
          href={page.href}
          aria-current={page.current}
          className={`flex h-[54px] flex-1 flex-col items-center justify-center gap-1 text-[13px] ${page.current ? 'font-semibold text-accent' : 'text-muted'}`}
        >
          <Icon name={page.key} size={22} />
          {page.name}
        </Link>
      ))}
    </nav>
  );
}

const rowClass =
  'flex h-11 shrink-0 items-center gap-[11px] rounded-[11px] px-3 small:justify-center small:px-0';

function Sidebar() {
  const words = useWords();
  const { person, counts } = useShop();
  return (
    <nav
      aria-label={words.mainMenu}
      className="flex w-[241px] shrink-0 flex-col gap-3.5 overflow-y-auto pt-3.5 pr-4 pb-3 pl-2.5 max-lg:hidden small:w-[70px] small:pr-3"
    >
      <div className="px-1.5 small:px-2">
        <Logo />
      </div>
      <ShopSwitcher />
      <div className="flex flex-col gap-[3px]">
        {usePages().map((page) => (
          <Link
            key={page.key}
            href={page.href}
            aria-current={page.current}
            title={page.name}
            className={`${rowClass} ${page.current ? 'raised font-semibold' : 'quiet text-muted'}`}
          >
            <span className={page.current && 'text-accent'}>
              <Icon name={page.key} />
            </span>
            <span className="flex-1 small:sr-only">{page.name}</span>
            {counts && (page.key === 'items' || page.key === 'udhaar') && (
              <span className="text-[13px] small:hidden">
                {counts[page.key]}
              </span>
            )}
          </Link>
        ))}
      </div>
      <div className="mt-auto flex flex-col gap-2.5">
        <button
          type="button"
          onClick={() => toast(words.notReady)}
          title={words.closeShop}
          className={`${rowClass} quiet text-muted`}
        >
          <Icon name="closeShop" />
          <span className="small:sr-only">{words.closeShop}</span>
        </button>
        <div className="flex items-center justify-between pr-0.5 pl-3 text-muted small:justify-center small:p-0">
          <span className="small:hidden">{words.theme}</span>
          <span className="text-ink">
            <ThemeButton />
          </span>
        </div>
        <div
          title={person.name}
          className="raised flex items-center gap-2.5 rounded-[14px] p-2 small:justify-center small:p-1"
        >
          <span className="grid size-[38px] shrink-0 place-items-center rounded-full bg-[#2f6fc4] font-semibold text-white">
            {firstLetters(person.name)}
          </span>
          <span className="min-w-0 leading-[1.3] small:sr-only">
            <span className="block truncate font-semibold">{person.name}</span>
            <span className="block text-[13px] text-muted">
              {words[person.role]}
            </span>
          </span>
        </div>
      </div>
    </nav>
  );
}

/** "Ramesh Patil" becomes "RP". Array.from, because a Hindi letter or an emoji can be longer than one. */
const firstLetters = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join('');

/** The name of the shop. With more than one shop, a tap opens the list. */
export function ShopSwitcher({ plain = false }: { plain?: boolean }) {
  const words = useWords();
  const shop = useShop();
  const [isOpen, setOpen] = useState(false);

  const name = (
    <>
      <span className="grid size-[38px] shrink-0 place-items-center rounded-[10px] bg-[#1f6b4f] text-[17px] font-[640] text-white">
        {Array.from(shop.name)[0]}
      </span>
      <span className="min-w-0 flex-1 leading-[1.3] small:sr-only">
        <span className="block truncate font-semibold">{shop.name}</span>
        <span className="block truncate text-[13px] text-muted">
          {shop.note}
        </span>
      </span>
    </>
  );
  const boxClass = plain
    ? 'flex min-w-0 flex-1 items-center gap-2.5'
    : 'raised flex w-full items-center gap-2.5 rounded-[14px] p-[9px] small:justify-center small:p-1';

  if (shop.shops.length < 2) return <div className={boxClass}>{name}</div>;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={boxClass}
        aria-haspopup="dialog"
      >
        {name}
        <span className="text-muted small:hidden">
          <Icon name="upDown" size={16} />
        </span>
      </button>
      {isOpen && (
        <Modal title={words.chooseShop} onClose={() => setOpen(false)}>
          <div className="flex flex-col gap-2">
            {shop.shops.map((other) => (
              <Link
                key={other.id}
                href={`/shop/${other.id}`}
                onClick={() => setOpen(false)}
                aria-current={other.id === shop.id ? 'true' : undefined}
                className="raised flex min-h-12 items-center justify-between rounded-xl px-4 font-semibold"
              >
                {other.name}
                {other.id === shop.id && <Icon name="tick" />}
              </Link>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}

/** The large rounded area. On a phone it is the whole screen above the tabs. */
export const panelClass =
  'flex min-h-0 min-w-0 flex-1 flex-col lg:outlined lg:rounded-[18px] lg:bg-panel';
