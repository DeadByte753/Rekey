// Needs DATABASE_URL. Works in a scratch database of its own, never in yours.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { after, before, test } from "node:test";
import { Client } from "pg";
import {
  checkLogin,
  createSession,
  createUser,
  deleteSession,
  getUserByToken,
} from "../lib/accounts.ts";
import { challenges } from "../lib/challenges/index.ts";
import { closePool, query } from "../lib/db.ts";
import { flagFor } from "../lib/derive.ts";
import { getLeaderboard, getPlayerRank, getSolvedSlugs, submitFlag } from "../lib/game.ts";
import type { Challenge, User } from "../lib/types.ts";
import { currentWeek } from "../lib/week.ts";

const PASSWORD = "correct horse battery";
const adminUrl = process.env.DATABASE_URL;
const scratch = `rekey_test_${process.pid}_${randomBytes(4).toString("hex")}`;

async function asAdmin(sql: string) {
  const client = new Client({ connectionString: adminUrl });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

async function dropScratch() {
  await closePool();
  await asAdmin(`drop database if exists ${scratch} with (force)`);
}

before(async () => {
  if (!adminUrl) throw new Error("Set DATABASE_URL to run these tests, or use npm test");
  await asAdmin(`create database ${scratch}`);
  try {
    const url = new URL(adminUrl);
    url.pathname = `/${scratch}`;
    process.env.DATABASE_URL = url.href;
    process.env.FLAG_SECRET = "test-secret-test-secret-test-secret";
    const schema = await readFile(new URL("../db/schema.sql", import.meta.url), "utf8");
    await query(schema);
    await query(schema); // it runs on every start, so it has to be repeatable
  } catch (error) {
    await dropScratch();
    throw error;
  }
});

after(async () => {
  if (adminUrl) await dropScratch();
});

let players = 0;
async function newPlayer(): Promise<User> {
  // Most tests don't need a real password hash, and scrypt is slow on purpose.
  const [user] = await query<User>(
    "insert into users (username, password_hash) values ($1, 'unused') returning id, username",
    [`player${++players}`],
  );
  return user;
}

const flagOf = (user: User, challenge: Challenge, now: Date) =>
  flagFor({ userId: user.id, slug: challenge.slug, week: currentWeek(now) });

const solve = (user: User, challenge: Challenge, now: Date) =>
  submitFlag(user.id, challenge.slug, flagOf(user, challenge, now), now);

const countBy = (statuses: string[], wanted: string) =>
  statuses.filter((status) => status === wanted).length;

test("signup rejects bad usernames and passwords", async () => {
  for (const username of ["", "ab", "a".repeat(21), "has space", "émile", "semi;colon", "abc\n"]) {
    const result = await createUser(username, PASSWORD);
    assert.ok(!result.ok && /username/.test(result.error), JSON.stringify(username));
  }
  for (const password of ["", "1234567", "x".repeat(129)]) {
    const result = await createUser("valid_name", password);
    assert.ok(!result.ok && /password/.test(result.error), `length ${password.length}`);
  }
  assert.deepEqual(await query("select id from users where username = 'valid_name'"), []);
});

test("usernames are unique regardless of case, also in parallel", async () => {
  const results = await Promise.all(
    ["Casey", "casey", "CASEY"].map((username) => createUser(username, PASSWORD)),
  );
  assert.equal(results.filter((result) => result.ok).length, 1);
  for (const result of results) if (!result.ok) assert.match(result.error, /taken/);
});

test("login needs the right password and doesn't say which part was wrong", async () => {
  const created = await createUser("Login-User", PASSWORD);
  assert.ok(created.ok);

  assert.deepEqual(await checkLogin("login-user", PASSWORD), created);
  const wrongPassword = await checkLogin("Login-User", "wrong password");
  const noSuchUser = await checkLogin("nobody-here", "wrong password");
  assert.equal(wrongPassword.ok, false);
  assert.deepEqual(wrongPassword, noSuchUser);

  const [row] = await query<{ password_hash: string }>(
    "select password_hash from users where id = $1",
    [created.user.id],
  );
  assert.match(row.password_hash, /^scrypt\$\d+\$\d+\$\d+\$/);
});

test("ten failed logins block the username for five minutes", async () => {
  assert.ok((await createUser("Target", PASSWORD)).ok);
  // Successful logins don't use up the limit.
  assert.ok((await checkLogin("Target", PASSWORD)).ok);

  const guesses = await Promise.all(
    Array.from({ length: 12 }, (_, i) =>
      checkLogin(i % 2 ? "target" : "TARGET", `wrong guess ${i}`),
    ),
  );
  const errors = guesses.map((guess) => (guess.ok ? "" : guess.error));
  assert.equal(errors.filter((error) => /Wrong username/.test(error)).length, 10);
  assert.equal(errors.filter((error) => /Too many/.test(error)).length, 2);
  assert.equal((await checkLogin("Target", PASSWORD)).ok, false);

  await query("update attempts set at = at - interval '5 minutes' where key = 'target'");
  assert.ok((await checkLogin("Target", PASSWORD)).ok);
});

test("sessions can be used, ended, and expire", async () => {
  const user = await newPlayer();
  const token = await createSession(user.id);
  assert.equal(Buffer.from(token, "base64url").length, 32);
  assert.deepEqual(await getUserByToken(token), user);
  assert.equal(await getUserByToken("made-up"), null);

  const stored = await query<{ token_hash: string; days: number }>(
    `select token_hash, extract(epoch from expires_at - now())::float8 / 86400 as days
     from sessions where user_id = $1`,
    [user.id],
  );
  assert.equal(stored.length, 1);
  assert.notEqual(stored[0].token_hash, token);
  assert.ok(stored[0].days > 29.9 && stored[0].days <= 30);

  await deleteSession(token);
  assert.equal(await getUserByToken(token), null);

  const old = await createSession(user.id);
  await query("update sessions set expires_at = now() where user_id = $1", [user.id]);
  assert.equal(await getUserByToken(old), null);
  await createSession(user.id);
  const left = await query("select 1 from sessions where user_id = $1", [user.id]);
  assert.equal(left.length, 1, "the expired session is pruned");
});

test("a flag scores once, and only for the player it belongs to", async () => {
  const now = new Date("2026-01-07T12:00:00Z");
  const [challenge, other] = challenges;
  const [ann, ben] = [await newPlayer(), await newPlayer()];
  const flag = flagOf(ann, challenge, now);

  assert.deepEqual(await submitFlag(ann.id, challenge.slug, "FLAG{nope}", now), { status: "wrong" });
  assert.deepEqual(await submitFlag(ann.id, challenge.slug, "", now), { status: "wrong" });
  assert.deepEqual(await submitFlag(ann.id, challenge.slug, flag + "x".repeat(5000), now), {
    status: "wrong",
  });
  assert.deepEqual(await submitFlag(ann.id, other.slug, flag, now), { status: "wrong" });
  assert.deepEqual(await submitFlag(ann.id, "no-such-challenge", flag, now), { status: "wrong" });
  assert.deepEqual(await submitFlag(ben.id, challenge.slug, flag, now), { status: "wrong" });
  assert.deepEqual(await getSolvedSlugs(ann.id, now), []);

  assert.deepEqual(await submitFlag(ann.id, challenge.slug, `  ${flag}\n`, now), {
    status: "correct",
    points: challenge.points,
  });
  assert.deepEqual(await submitFlag(ann.id, challenge.slug, flag, now), {
    status: "already-solved",
  });
  assert.deepEqual(await getSolvedSlugs(ann.id, now), [challenge.slug]);
  assert.deepEqual(await getSolvedSlugs(ben.id, now), []);
});

test("ten parallel correct submissions score exactly once", async () => {
  const now = new Date("2026-01-14T12:00:00Z");
  const [challenge] = challenges;
  const user = await newPlayer();
  const results = await Promise.all(Array.from({ length: 10 }, () => solve(user, challenge, now)));
  const statuses = results.map((result) => result.status);
  assert.equal(countBy(statuses, "correct"), 1);
  assert.equal(countBy(statuses, "already-solved"), 9);
  assert.equal((await getPlayerRank(user.id, currentWeek(now)))?.points, challenge.points);
});

test("ten submissions per minute, across all challenges, also in parallel", async () => {
  const now = new Date("2026-01-21T12:00:00Z");
  const user = await newPlayer();
  const results = await Promise.all(
    Array.from({ length: 25 }, (_, i) =>
      submitFlag(user.id, challenges[i % challenges.length].slug, "FLAG{guess}", now),
    ),
  );
  const statuses = results.map((result) => result.status);
  assert.equal(countBy(statuses, "wrong"), 10);
  assert.equal(countBy(statuses, "rate-limited"), 15);
  assert.equal((await solve(user, challenges[0], now)).status, "rate-limited");

  assert.equal((await solve(await newPlayer(), challenges[0], now)).status, "correct");

  await query("update attempts set at = at - interval '1 minute' where key = $1", [user.id]);
  assert.equal((await solve(user, challenges[0], now)).status, "correct");
});

test("the leaderboard sorts by points, then by who got there first", async () => {
  const at = (minute: number) => new Date(Date.UTC(2026, 0, 28, 12, minute));
  const week = currentWeek(at(0));
  const [a, b] = challenges;
  const [slow, fast, top, idle] = [
    await newPlayer(),
    await newPlayer(),
    await newPlayer(),
    await newPlayer(),
  ];

  // slow starts first but finishes the pair last.
  await solve(slow, a, at(0));
  await solve(fast, b, at(1));
  await solve(fast, a, at(2));
  await solve(slow, b, at(3));
  for (const [i, challenge] of challenges.slice(0, 3).entries()) {
    await solve(top, challenge, at(10 + i));
  }

  const board = await getLeaderboard(week);
  assert.deepEqual(board, [
    {
      rank: 1,
      username: top.username,
      points: a.points + b.points + challenges[2].points,
      solved: challenges.slice(0, 3).map((challenge) => challenge.slug),
    },
    { rank: 2, username: fast.username, points: a.points + b.points, solved: [b.slug, a.slug] },
    { rank: 3, username: slow.username, points: a.points + b.points, solved: [a.slug, b.slug] },
  ]);

  assert.deepEqual(await getLeaderboard(week, 1), board.slice(0, 1));
  for (const [i, user] of [top, fast, slow].entries()) {
    const { rank, points } = board[i];
    assert.deepEqual(await getPlayerRank(user.id, week), { rank, points });
  }
  assert.equal(await getPlayerRank(idle.id, week), null);
});

test("on Monday 00:00 UTC everything opens again and last week is kept", async () => {
  const sunday = new Date("2026-12-27T23:59:59.999Z");
  const monday = new Date("2026-12-28T00:00:00.000Z");
  const [challenge] = challenges;
  const user = await newPlayer();
  const oldFlag = flagOf(user, challenge, sunday);
  const newFlag = flagOf(user, challenge, monday);
  assert.notEqual(oldFlag, newFlag);

  assert.equal((await submitFlag(user.id, challenge.slug, oldFlag, sunday)).status, "correct");
  assert.deepEqual(await getSolvedSlugs(user.id, sunday), [challenge.slug]);
  const lastWeek = await getLeaderboard("2026-12-21");
  assert.equal(lastWeek.length, 1);

  assert.deepEqual(await getSolvedSlugs(user.id, monday), []);
  assert.deepEqual(await getLeaderboard("2026-12-28"), []);
  assert.equal(await getPlayerRank(user.id, "2026-12-28"), null);
  assert.deepEqual(await submitFlag(user.id, challenge.slug, oldFlag, monday), {
    status: "expired",
  });

  assert.deepEqual(await submitFlag(user.id, challenge.slug, newFlag, monday), {
    status: "correct",
    points: challenge.points,
  });
  assert.deepEqual(await getSolvedSlugs(user.id, monday), [challenge.slug]);
  assert.equal((await getLeaderboard("2026-12-28"))[0].username, user.username);
  assert.deepEqual(await getLeaderboard("2026-12-21"), lastWeek);
});
