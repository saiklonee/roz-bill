import pg from 'pg';
import { letAppLogIn, migrate } from '../db/migrate.ts';
import { seed } from '../db/seed.ts';

const address = 'localhost:55432';
export const ownerUrl = (name: string) =>
  `postgresql://postgres:postgres@${address}/${name}`;
export const appUrl = (name: string) =>
  `postgresql://rozbill_app:local-only@${address}/${name}`;

/** A new database with the sample data, only for tests, on this computer. */
export async function makeDatabase(name: 'rozbill_test' | 'rozbill_e2e') {
  const server = new pg.Client(ownerUrl('postgres'));
  try {
    await server.connect();
  } catch (error) {
    throw new Error('No test database. Start it with "npm run db:start".', {
      cause: error,
    });
  }
  await server.query(`drop database if exists ${name} with (force)`);
  await server.query(`create database ${name}`);
  await server.end();

  const client = new pg.Client(ownerUrl(name));
  await client.connect();
  await migrate(client);
  await letAppLogIn(client, appUrl(name));
  await seed(client);
  await client.end();
}
