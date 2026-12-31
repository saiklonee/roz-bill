import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import type { ClientBase } from 'pg';

const folder = path.join(import.meta.dirname, 'migrations');

/** Runs the migrations that this database has not seen yet, and returns their names. */
export async function migrate(client: ClientBase) {
  const files = (await readdir(folder))
    .filter((f) => f.endsWith('.sql'))
    .sort();

  await client.query('begin');
  try {
    // Only one person can migrate at a time. The lock ends with the transaction.
    await client.query('select pg_advisory_xact_lock(1)');
    await client.query(
      `create table if not exists schema_migrations (
         name text primary key,
         applied_at timestamptz not null default now()
       )`,
    );
    const { rows } = await client.query<{ name: string }>(
      'select name from schema_migrations',
    );
    const done = new Set(rows.map((row) => row.name));
    const pending = files.filter((file) => !done.has(file));

    for (const file of pending) {
      await client.query(await readFile(path.join(folder, file), 'utf8'));
      await client.query('insert into schema_migrations (name) values ($1)', [
        file,
      ]);
    }
    await client.query('commit');
    return pending;
  } catch (error) {
    await client.query('rollback');
    throw error;
  }
}

/**
 * Lets the app log in with the name and password that are in DATABASE_URL. So the password
 * is never in a migration, and never in Git.
 */
export async function letAppLogIn(client: ClientBase, appUrl: string) {
  const { username, password } = new URL(appUrl);
  if (username !== 'rozbill_app' || !password) {
    throw new Error(
      'DATABASE_URL must log in as rozbill_app, with a password. See .env.example.',
    );
  }
  // This command can not take a parameter, so Postgres itself puts the quotes around it.
  const { rows } = await client.query<{ command: string }>(
    "select format('alter role rozbill_app login password %L', $1::text) as command",
    [decodeURIComponent(password)],
  );
  await client.query(rows[0]!.command);
}
