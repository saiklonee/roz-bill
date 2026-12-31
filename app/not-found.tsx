'use client';

import Link from 'next/link';
import { Front } from '../components/front';
import { useWords } from '../lib/words';

export default function NotFound() {
  const words = useWords();
  return (
    <Front title={words.notFoundTitle}>
      <p className="mt-3 text-muted">{words.notFoundText}</p>
      <Link
        href="/"
        className="go touch mt-6 block rounded-xl p-3 font-semibold"
      >
        {words.toStart}
      </Link>
    </Front>
  );
}
