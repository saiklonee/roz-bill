import { asPerson } from './db.ts';

/** Who is admin stands in the environment. The email comes from Google, which has checked it. */
export function isAdmin(
  person: { email: string; emailVerified: boolean } | undefined,
) {
  const admin = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return (
    !!admin && !!person?.emailVerified && person.email.toLowerCase() === admin
  );
}

export interface AdminCounts {
  shops: number;
  /** Made a bill in the last 7 days. */
  active: number;
  bills: number;
}

export const adminCounts = () =>
  asPerson('', async (client) => {
    const { rows } = await client.query<AdminCounts>(
      'select shops, active, bills from admin_counts()',
    );
    return rows[0]!;
  });
