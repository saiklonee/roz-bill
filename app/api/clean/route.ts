import { deleteOldDemos } from '../../../server/demo';

/**
 * Vercel calls this once a day: see vercel.json. It needs no password, because it only deletes
 * demo shops that are over already.
 */
export async function GET() {
  await deleteOldDemos();
  return new Response(null, { status: 204 });
}
