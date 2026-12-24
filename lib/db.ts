import { attachDatabasePool } from "@vercel/functions";
import { Pool } from "pg";
import type { QueryResultRow } from "pg";

// On globalThis so that hot reload in dev reuses the pool instead of leaking one.
const store = globalThis as typeof globalThis & { rekeyPool?: Pool };

function getPool(): Pool {
  if (!store.rekeyPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL must be set");
    const pool = new Pool({ connectionString, connectionTimeoutMillis: 10_000 });
    // Without a listener, a dropped idle connection would crash the process.
    pool.on("error", (error) => console.error("Idle PostgreSQL connection failed:", error.message));
    // Vercel pauses the site between visits. This closes idle connections first,
    // so the next visitor doesn't get a dead one. It does nothing elsewhere.
    attachDatabasePool(pool);
    store.rekeyPool = pool;
  }
  return store.rekeyPool;
}

/** Runs one statement and returns its rows. */
export async function query<Row extends QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<Row[]> {
  return (await getPool().query<Row>(text, params)).rows;
}

export async function closePool(): Promise<void> {
  const pool = store.rekeyPool;
  store.rekeyPool = undefined;
  await pool?.end();
}

// Must be at least as long as the longest window passed to takeAttempt().
const KEEP_ATTEMPTS_SECONDS = 60 * 60;

/**
 * Rate limiting: records an attempt and returns its id, or returns null when
 * `limit` attempts were already recorded in the last `windowSeconds`.
 * The lock makes parallel requests for the same key take turns, so exactly
 * `limit` of them get through.
 */
export async function takeAttempt(
  kind: string,
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<string | null> {
  await query(
    `delete from attempts where id in (
       select id from attempts where at < now() - make_interval(secs => $1)
       limit 1000 for update skip locked)`,
    [KEEP_ATTEMPTS_SECONDS],
  );

  const client = await getPool().connect();
  let failure: Error | undefined;
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`${kind}:${key}`]);
    // A separate statement, so it sees what the previous lock holder committed.
    const { rows } = await client.query<{ id: string }>(
      `insert into attempts (kind, key)
       select $1::text, $2::text
       where (select count(*) from attempts
              where kind = $1 and key = $2 and at > now() - make_interval(secs => $4)) < $3
       returning id`,
      [kind, key, limit, windowSeconds],
    );
    await client.query("commit");
    return rows[0]?.id ?? null;
  } catch (error) {
    failure = error instanceof Error ? error : new Error(String(error));
    throw error;
  } finally {
    // Releasing with an error closes the connection, which also rolls back.
    client.release(failure);
  }
}

/** Takes back an attempt that should not count towards the limit. */
export async function forgetAttempt(id: string): Promise<void> {
  await query("delete from attempts where id = $1", [id]);
}
