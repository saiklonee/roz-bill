import pg from 'pg';

// Sums come as "bigint" and days as "date". Without this, pg gives a text for the first,
// and for the second a moment in the time zone of the server.
pg.types.setTypeParser(pg.types.builtins.INT8, Number);
pg.types.setTypeParser(pg.types.builtins.DATE, (day) => day);

export interface Member {
  userId: string;
  shopId: string;
  role: 'owner' | 'staff';
}

let pool: pg.Pool | undefined;

/** Made at the first use, so the app can be built without a database. */
export function getPool() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is missing. See .env.example.');
  }
  if (pool) return pool;
  pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    max: 5,
    connectionTimeoutMillis: 10_000,
  });
  // The database closes connections that nobody uses. The pool then makes a new one, but without
  // this line Node.js would treat it as a crash.
  pool.on('error', (error) => console.error('database:', error.message));
  return pool;
}

type Work<Result> = (client: pg.PoolClient) => Promise<Result>;

/**
 * The one way to the data of a shop: one transaction, in which the database knows the shop,
 * the person and the role. Take the role from findShop, never from the browser.
 */
export const inShop = <Result>(member: Member, work: Work<Result>) =>
  transaction([member.shopId, member.userId, member.role], work);

/** For the few functions that need a person but no shop, such as my_shops(). */
export const asPerson = <Result>(userId: string, work: Work<Result>) =>
  transaction(['', userId, ''], work);

async function transaction<Result>(
  shopPersonRole: [string, string, string],
  work: Work<Result>,
) {
  const client = await getPool().connect();
  let broken = false;
  try {
    await client.query('begin');
    // "true" means only for this transaction. The next one on the same connection may be
    // of another shop.
    const { rows } = await client.query<{ sees_all: boolean }>(
      `select set_config('app.shop_id', $1, true), set_config('app.user_id', $2, true),
         set_config('app.role', $3, true),
         (select rolsuper or rolbypassrls from pg_roles where rolname = current_user) as sees_all`,
      shopPersonRole,
    );
    if (rows[0]!.sees_all) {
      throw new Error(
        'The app must connect as rozbill_app, not as the owner of the database.',
      );
    }
    const result = await work(client);
    await client.query('commit');
    return result;
  } catch (error) {
    // If even this fails, the connection is broken and must not be used again.
    await client.query('rollback').catch(() => (broken = true));
    throw error;
  } finally {
    client.release(broken);
  }
}
