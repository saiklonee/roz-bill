'use client';

import Link from 'next/link';
import { useWords } from '../lib/words';
import { Front } from './front';

const contact = 'saiprithvitech@gmail.com';

/** What is saved, who sees it, and how to delete it. In plain words. */
export function PrivacyPage() {
  const words = useWords();
  return (
    <Front title={words.privacyTitle}>
      {words.privacy.map(({ title, text }) => (
        <section key={title} className="mt-6">
          <h2 className="font-semibold">{title}</h2>
          <p className="mt-1 text-muted">{text}</p>
        </section>
      ))}
      <section className="mt-6">
        <h2 className="font-semibold">{words.contactTitle}</h2>
        <p className="mt-1 text-muted">{words.contactText}</p>
        <a
          href={`mailto:${contact}`}
          className="inline-flex min-h-11 items-center font-semibold text-accent"
        >
          {contact}
        </a>
      </section>
      <Link
        href="/"
        className="second touch mt-8 block rounded-xl p-3 text-center font-semibold"
      >
        {words.toStart}
      </Link>
    </Front>
  );
}
