// The database commands: node db/run.ts migrate | live | problems | seed | reset
import pg from 'pg';
import { letAppLogIn, migrate } from './migrate.ts';
import { markAsLive, refuseOnLive, reset, seed } from './seed.ts';

const { DATABASE_OWNER_URL, DATABASE_URL } = process.env;

async function run(command: string | undefined, client: pg.Client) {
  if (command === 'migrate' || command === 'live') {
    const names = await migrate(client);
    await letAppLogIn(client, DATABASE_URL!);
    // From now on "seed" and "reset" refuse this database.
    if (command === 'live') await markAsLive(client);
    return names.length
      ? `Applied ${names.join(', ')}`
      : 'Nothing new to apply';
  }
  if (command === 'problems') {
    const { rows } = await client.query<Record<string, string>>(
      `select to_char(p.created_at at time zone 'Asia/Kolkata', 'DD Mon HH24:MI') as at,
         s.name as shop, p.role, p.page, p.version, p.message
       from problems p join shops s on s.id = p.shop_id
       where p.created_at > now() - interval '30 days' order by p.created_at`,
    );
    return rows.length
      ? rows
          .map(
            (one) =>
              `${one.at}  ${one.shop} (${one.role}), ${one.page}, version ${one.version}\n  ${one.message}`,
          )
          .join('\n')
      : 'No messages in the last 30 days';
  }
  if (command !== 'seed' && command !== 'reset') {
    throw new Error('Use migrate, live, problems, seed or reset.');
  }

  await refuseOnLive(client);
  // Leaving without "commit" undoes everything, because the connection closes.
  await client.query('begin');
  if (command === 'reset') await reset(client);
  const { rowCount } = await client.query('select from shops limit 1');
  if (rowCount) throw new Error('There is data already. Use db:reset.');
  await seed(client);
  await client.query('commit');
  return 'The sample data is in place';
}

try {
  if (!DATABASE_OWNER_URL || !DATABASE_URL) {
    throw new Error(
      'DATABASE_OWNER_URL or DATABASE_URL is missing. See .env.example.',
    );
  }
  const client = new pg.Client({
    // Neon wants migrations on the direct connection, not the pooled one.
    connectionString: DATABASE_OWNER_URL.replace('-pooler.', '.'),
    connectionTimeoutMillis: 10_000,
  });
  try {
    await client.connect();
    console.log(await run(process.argv[2], client));
  } finally {
    await client.end();
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Unknown error');
  process.exitCode = 1;
}
