'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { useShopDay, useTill } from '../lib/phone/till';
import { useWords } from '../lib/words';
import { Avatar } from './avatar';
import { Icon } from './icon';
import { Logo } from './logo';
import { Modal } from './modal';
import { ThemeSwitch } from './theme-switch';

export interface ShopView {
  id: string;
  name: string;
  /** The small text under the name, such as "Open since 7:12 am". */
  note: string;
  /** A green dot next to the note. */
  isOpen?: boolean;
  /** The address of the logo or photo. */
  photo?: string;
  person: { name: string; role: 'owner' | 'staff'; photo?: string };
  /** Small numbers next to the pages, where they are known. */
  isDemo: boolean;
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

let lastPage = '';
/** Where someone was before they opened More, for "Something wrong?". */
export const pageBeforeMore = () => lastPage;

const pages = [
  { key: 'today', path: '', ownerOnly: true },
  { key: 'bill', path: '/bill', ownerOnly: false },
  { key: 'items', path: '/items', ownerOnly: true },
  { key: 'udhaar', path: '/udhaar', ownerOnly: false },
  { key: 'more', path: '/more', ownerOnly: false },
] as const;

/** The sidebar on a computer, the five tabs on a phone, and the page. */
export function ShopFrame({
  shop,
  children,
}: {
  shop: ShopView;
  children: ReactNode;
}) {
  const path = usePathname();
  useEffect(() => {
    if (!path.endsWith('/more')) lastPage = path;
  }, [path]);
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
  const { id, person } = useShop();
  const base = `/shop/${id}`;
  const path = usePathname();
  // The tab of a page below it, such as one item, is also marked.
  const isOpen = (page: string) =>
    path === base + page || (page !== '' && path.startsWith(`${base}${page}/`));
  return pages
    .filter((page) => person.role === 'owner' || !page.ownerOnly)
    .map((page) => ({
      key: page.key,
      href: base + page.path,
      name: words.pages[page.key],
      current: isOpen(page.path) ? ('page' as const) : undefined,
    }));
}

function Tabs() {
  const words = useWords();
  return (
    <nav
      aria-label={words.mainMenu}
      className="flex border-t border-line bg-panel px-2 pt-1.5 pb-[max(12px,env(safe-area-inset-bottom))] lg:hidden"
    >
      {usePages().map((page) => (
        <Link
          key={page.key}
          href={page.href}
          aria-current={page.current}
          className={`flex h-[54px] flex-1 flex-col items-center justify-center gap-1 text-[13px] ${page.current ? 'font-semibold text-accent' : 'text-muted'}`}
        >
          <span
            className={`rounded-full px-4 py-0.5 ${page.current ? 'bg-accent-bg' : ''}`}
          >
            <Icon name={page.key} size={22} />
          </span>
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
  const { person } = useShop();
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
            className={`${rowClass} ${page.current ? 'bg-accent-bg font-semibold text-accent' : 'quiet text-muted'}`}
          >
            <Icon name={page.key} />
            <span className="flex-1 small:sr-only">{page.name}</span>
          </Link>
        ))}
      </div>
      <div className="mt-auto flex flex-col gap-2.5">
        <WaitingNote className="self-start pl-3 small:sr-only" />
        <ShutterLink
          className={`${rowClass} quiet text-muted`}
          nameClass="small:sr-only"
        />
        {/* The narrow sidebar has no room for three. There it is on the page "More". */}
        <div className="flex items-center justify-between pl-3 text-muted small:hidden">
          <span>{words.theme}</span>
          <ThemeSwitch />
        </div>
        <div
          title={person.name}
          className="raised flex items-center gap-2.5 rounded-[14px] p-2 small:justify-center small:p-1"
        >
          <Avatar of="person" name={person.name} photo={person.photo} />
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

/** Open shop, Close shop or Count again: what comes next for this person, if anything. */
export function ShutterLink({
  className,
  nameClass,
}: {
  className: string;
  nameClass?: string;
}) {
  const words = useWords();
  const { id, person } = useShop();
  const { state } = useShopDay();
  const isOwner = person.role === 'owner';
  if (state === 'unknown' || (state !== 'notOpened' && !isOwner)) return null;
  const name = {
    notOpened: words.openShop,
    open: words.closeShop,
    closed: words.countAgain,
  }[state];
  const inside = (
    <>
      <Icon name="closeShop" />
      <span className={nameClass}>{name}</span>
    </>
  );
  return (
    <Link
      href={`/shop/${id}/${state === 'notOpened' ? 'open' : 'close'}`}
      title={name}
      className={className}
    >
      {inside}
    </Link>
  );
}

/** How many bills are only on this phone. Nothing when all are sent. */
export function WaitingNote({ className = '' }: { className?: string }) {
  const words = useWords();
  const { waiting } = useTill();
  if (waiting.length === 0) return null;
  return (
    <span
      role="status"
      className={`flex items-center gap-1.5 text-[13px] text-muted ${className}`}
    >
      <Icon name="waiting" size={16} />
      {words.waiting(waiting.length)}
    </span>
  );
}

/** The name of the shop. With more than one shop, a tap opens the list. */
export function ShopSwitcher({ plain = false }: { plain?: boolean }) {
  const words = useWords();
  const shop = useShop();
  const [isOpen, setOpen] = useState(false);

  const name = (
    <>
      <Avatar of="shop" name={shop.name} photo={shop.photo} />
      <span className="min-w-0 flex-1 leading-[1.3] small:sr-only">
        <span className="block truncate font-semibold">{shop.name}</span>
        <span className="flex items-center gap-1.5 text-[13px] text-muted">
          {shop.isOpen && (
            <span className="size-2 shrink-0 rounded-full bg-good" />
          )}
          <span className="truncate">{shop.note}</span>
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
