'use client';

import { useWords } from '../lib/words';
import { Page } from './page';

/** Only its title for now. The udhaar book comes in stage 8. */
export function UdhaarPage() {
  const words = useWords();
  return (
    <Page title={words.pages.udhaar}>
      <p className="text-muted">{words.udhaarEmpty}</p>
    </Page>
  );
}
