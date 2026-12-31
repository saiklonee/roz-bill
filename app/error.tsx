'use client';

import { Front } from '../components/front';
import { useWords } from '../lib/words';

export default function ErrorPage({ reset }: { reset: () => void }) {
  const words = useWords();
  return (
    <Front title={words.problemTitle}>
      <p className="mt-3 text-muted">{words.problemText}</p>
      <button
        onClick={reset}
        className="go touch mt-6 w-full rounded-xl p-3 font-semibold"
      >
        {words.tryAgain}
      </button>
    </Front>
  );
}
