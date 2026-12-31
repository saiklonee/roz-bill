import { createHmac } from 'node:crypto';

/**
 * A print of the internet address of a visitor, only for counting. Without our secret nobody can
 * turn it back. Vercel fills in "x-real-ip" itself, so a visitor can not choose it. On our own
 * computer there is none, and then nothing is counted.
 */
export function visitorPrint(headers: Headers) {
  const address = headers.get('x-real-ip');
  return address
    ? createHmac('sha256', process.env.BETTER_AUTH_SECRET!)
        .update(address)
        .digest('base64url')
    : null;
}
