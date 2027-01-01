'use client';

import type { AdminCounts } from '../server/admin';
import { useWords } from '../lib/words';
import { Front } from './front';

export function AdminPage({ counts }: { counts: AdminCounts }) {
  const words = useWords();
  return (
    <Front title={words.adminTitle}>
      <dl className="mt-6 grid gap-3">
        {(['shops', 'active', 'bills'] as const).map((name) => (
          <div
            key={name}
            className="raised flex items-baseline justify-between gap-3 rounded-2xl p-4"
          >
            <dt className="text-muted">{words.adminCounts[name]}</dt>
            <dd className="big text-[28px]">
              {counts[name].toLocaleString('en-IN')}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-muted">{words.adminText}</p>
    </Front>
  );
}
