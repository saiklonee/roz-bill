import { toNextJsHandler } from 'better-auth/next-js';
import { getAuth } from '../../../../server/auth.ts';

export const { GET, POST } = toNextJsHandler((request) =>
  getAuth().handler(request),
);
