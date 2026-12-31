import { createAuthClient } from 'better-auth/react';

/** The login in the browser. It talks to app/api/auth. */
export const login = createAuthClient();
