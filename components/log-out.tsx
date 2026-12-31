'use client';

import { useRouter } from 'next/navigation';
import { forgetShop } from '../lib/phone/app-copy';
import { login } from '../lib/login';
import { useWords } from '../lib/words';
import { toast } from './toast';

export function LogOut({
  className,
  isBlocked = false,
}: {
  className: string;
  /** Some bills are only on this phone. The next person could not send them. */
  isBlocked?: boolean;
}) {
  const words = useWords();
  const router = useRouter();

  async function logOut() {
    if (isBlocked) return toast(words.logOutWaiting);
    const { error } = await login.signOut().catch(() => ({ error: true }));
    if (error) return toast(words.loginFailed);
    forgetShop();
    router.replace('/');
    // Also forgets the pages of this person that the browser kept.
    router.refresh();
  }

  return (
    <button
      onClick={logOut}
      className={`touch rounded-xl px-4 py-3 text-center font-semibold ${className}`}
    >
      {words.logOut}
    </button>
  );
}
