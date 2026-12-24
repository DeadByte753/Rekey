import { query } from "./db.ts";

// Pages and actions check for an admin too. These check again in the same
// statement that makes the change, so a mistake elsewhere can't get past them.
const IS_ADMIN = "exists (select 1 from users where id = $1 and is_admin and suspended_at is null)";

export type PlayerRow = {
  id: string;
  username: string;
  email: string | null;
  verified: boolean;
  isAdmin: boolean;
  suspended: boolean;
  joined: Date;
  weekPoints: number;
};

export type LogRow = { id: string; at: Date; admin: string; action: string; player: string };

export const PAGE_SIZE = 50;

/** One page of players, newest first, whose name or email contains `search`. */
export async function listPlayers(
  adminId: string,
  search: string,
  page: number,
  week: string,
): Promise<{ players: PlayerRow[]; more: boolean }> {
  const rows = await query<PlayerRow>(
    `select id, username, email, email_verified_at is not null as verified,
            is_admin as "isAdmin", suspended_at is not null as suspended, created_at as joined,
            (select coalesce(sum(points), 0)::int from solves
             where user_id = users.id and week = $5) as "weekPoints"
     from users
     where ${IS_ADMIN} and (strpos(lower(username), lower($2)) > 0
        or strpos(lower(email), lower($2)) > 0)
     order by created_at desc, id
     limit $3 + 1 offset $4`,
    [adminId, search, PAGE_SIZE, page * PAGE_SIZE, week],
  );
  return { players: rows.slice(0, PAGE_SIZE), more: rows.length > PAGE_SIZE };
}

export type Stats = { players: number; verified: number; suspended: number; active: number };

export async function getStats(adminId: string, week: string): Promise<Stats | null> {
  const [stats] = await query<Stats>(
    `select count(*)::int as players,
            count(email_verified_at)::int as verified,
            count(suspended_at)::int as suspended,
            (select count(distinct user_id)::int from solves where week = $2) as active
     from users having ${IS_ADMIN}`,
    [adminId, week],
  );
  return stats ?? null;
}

export async function getAdminLog(adminId: string): Promise<LogRow[]> {
  return query<LogRow>(
    `select id, at, admin_name as admin, action, player_name as player
     from admin_log where ${IS_ADMIN} order by id desc limit 20`,
    [adminId],
  );
}

/**
 * Runs a change to one player and logs it, both or neither. `change` is SQL that
 * changes player $2 and returns the username. Admins can't be changed from here.
 */
async function changePlayer(
  adminId: string,
  playerId: string,
  action: string,
  change: string,
  extra: unknown[] = [],
): Promise<string | null> {
  const [row] = await query<{ username: string }>(
    `with changed as (${change})
     insert into admin_log (admin_name, action, player_name)
     select (select username from users where id = $1), $3, username from changed
     returning player_name as username`,
    [adminId, playerId, action, ...extra],
  );
  return row?.username ?? null;
}

const TARGET = `id = $2 and not is_admin and ${IS_ADMIN}`;

/** Suspended players are logged out, can't log in and leave the leaderboard. */
export async function suspendPlayer(adminId: string, playerId: string): Promise<string | null> {
  const username = await changePlayer(
    adminId,
    playerId,
    "suspended",
    `update users set suspended_at = now() where ${TARGET} and suspended_at is null returning username`,
  );
  if (username) await query("delete from sessions where user_id = $1", [playerId]);
  return username;
}

export async function restorePlayer(adminId: string, playerId: string): Promise<string | null> {
  return changePlayer(
    adminId,
    playerId,
    "restored",
    `update users set suspended_at = null where ${TARGET} and suspended_at is not null returning username`,
  );
}

/** Deletes the account and its solves for good. `typed` must be the username. */
export async function deletePlayer(
  adminId: string,
  playerId: string,
  typed: string,
): Promise<string | null> {
  return changePlayer(
    adminId,
    playerId,
    "deleted",
    `delete from users where ${TARGET} and username = $4 returning username`,
    [typed],
  );
}
