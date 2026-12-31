'use client';

import { useRouter } from 'next/navigation';
import { login } from '../lib/login';
import { useWords } from '../lib/words';
import { toast } from './toast';

export function LogOut({ className }: { className: string }) {
  const words = useWords();
  const router = useRouter();

  async function logOut() {
    const { error } = await login.signOut().catch(() => ({ error: true }));
    if (error) return toast(words.loginFailed);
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
