import { createHash } from 'node:crypto';

/** What the table "operations" knows about an id. */
export interface Before {
  kind: string;
  content_hash: string;
}

/** A short print of the content. Any change in it gives another print. */
export const printOf = (content: unknown) =>
  createHash('sha256').update(JSON.stringify(content)).digest('hex');

/**
 * The phone sends again when it got no answer, so an id can come twice.
 * - new: do the work.
 * - same: it was done before. Say yes again and change nothing.
 * - different: this id already means something else. Refuse it, so that no bill gets lost silently.
 */
export function decide(
  now: Before,
  before: Before | undefined,
): 'new' | 'same' | 'different' {
  if (!before) return 'new';
  return before.kind === now.kind && before.content_hash === now.content_hash
    ? 'same'
    : 'different';
}
