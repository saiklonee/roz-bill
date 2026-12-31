import { makeDatabase } from './make-database.ts';

// Before every test file, so that no file depends on what another one left behind.
await makeDatabase('rozbill_test');
