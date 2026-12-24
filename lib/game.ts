import { timingSafeEqual } from "node:crypto";
import { getChallenge } from "./challenges/index.ts";
import { query, takeAttempt } from "./db.ts";
import { flagFor } from "./derive.ts";
import type { LeaderboardRow, SubmitResult } from "./types.ts";
import { currentWeek, shiftWeek } from "./week.ts";

const MAX_SUBMISSIONS = 10;
const SUBMISSION_WINDOW_SECONDS = 60;
const MAX_INPUT_LENGTH = 100;

function sameText(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  // The length of a flag is no secret, its content is.
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function submitFlag(
  userId: string,
  slug: string,
  input: string,
  now: Date = new Date(),
): Promise<SubmitResult> {
  const challenge = getChallenge(slug);
  if (!challenge) return { status: "wrong" };

  const attempt = await takeAttempt("submit", userId, MAX_SUBMISSIONS, SUBMISSION_WINDOW_SECONDS);
  if (!attempt) return { status: "rate-limited" };

  const guess = input.trim();
  if (guess.length > MAX_INPUT_LENGTH) return { status: "wrong" };

  const week = currentWeek(now);
  if (!sameText(guess, flagFor({ userId, slug, week }))) {
    const lastWeek = shiftWeek(week, -1);
    const isOld = sameText(guess, flagFor({ userId, slug, week: lastWeek }));
    return { status: isOld ? "expired" : "wrong" };
  }

  // The primary key decides who was first, so parallel requests score once.
  const inserted = await query(
    `insert into solves (user_id, challenge, week, points, solved_at)
     values ($1, $2, $3, $4, $5)
     on conflict do nothing
     returning challenge`,
    [userId, slug, week, challenge.points, now.toISOString()],
  );
  return inserted.length > 0
    ? { status: "correct", points: challenge.points }
    : { status: "already-solved" };
}

export async function getSolvedSlugs(userId: string, now: Date = new Date()): Promise<string[]> {
  const rows = await query<{ challenge: string }>(
    "select challenge from solves where user_id = $1 and week = $2 order by solved_at, challenge",
    [userId, currentWeek(now)],
  );
  return rows.map((row) => row.challenge);
}

// Everyone's standing in week $1. Most points first, then whoever got there first.
const RANKED = `
  select user_id,
         sum(points)::int as points,
         array_agg(challenge order by solved_at, challenge) as solved,
         (row_number() over (order by sum(points) desc, max(solved_at), user_id))::int as rank
  from solves
  where week = $1
  group by user_id`;

export async function getLeaderboard(week: string, limit = 100): Promise<LeaderboardRow[]> {
  return query<LeaderboardRow>(
    `select r.rank, u.username, r.points, r.solved
     from (${RANKED}) r join users u on u.id = r.user_id
     order by r.rank
     limit $2`,
    [week, limit],
  );
}

export async function getPlayerRank(
  userId: string,
  week: string,
): Promise<{ rank: number; points: number } | null> {
  const [row] = await query<{ rank: number; points: number }>(
    `select rank, points from (${RANKED}) r where user_id = $2`,
    [week, userId],
  );
  return row ?? null;
}
