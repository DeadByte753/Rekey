import assert from "node:assert/strict";
import { test } from "node:test";
import {
  checkLogin,
  createSession,
  createUser,
  getUserByToken,
  USER_COLUMNS,
} from "../lib/accounts.ts";
import {
  deletePlayer,
  getAdminLog,
  getStats,
  listPlayers,
  restorePlayer,
  suspendPlayer,
} from "../lib/admin.ts";
import { query } from "../lib/db.ts";
import {
  confirmEmail,
  isEmail,
  mayMail,
  resetPassword,
  startReset,
  startVerification,
  whoseLink,
} from "../lib/email-links.ts";
import { getLeaderboard } from "../lib/game.ts";
import { hashPassword } from "../lib/passwords.ts";
import type { Mail, User } from "../lib/types.ts";
import { currentWeek } from "../lib/week.ts";
import { useScratchDatabase } from "./scratch.ts";

const PASSWORD = "correct horse battery";
const NEW_PASSWORD = "a different password";

useScratchDatabase();

let count = 0;
/** An address no other test uses. */
const newAddress = () => `198.51.100.${++count}`;

async function newPlayer({ admin = false, hash = "unused" } = {}): Promise<User> {
  const [user] = await query<User>(
    `insert into users (username, password_hash, is_admin) values ($1, $2, $3)
     returning ${USER_COLUMNS}`,
    [`person${++count}`, hash, admin],
  );
  return user;
}

function tokenIn(mail: Mail | null): string {
  const token = mail && /\?token=([\w-]{43})\n/.exec(mail.text)?.[1];
  assert.ok(token, "the email has a link");
  return token;
}

async function verifiedPlayer(email: string, hash?: string): Promise<User> {
  const user = await newPlayer({ hash });
  assert.equal(await confirmEmail(tokenIn(await startVerification(user.id, email))), "confirmed");
  return user;
}

const isVerified = async (user: User) =>
  (await query<{ yes: boolean }>(
    "select email_verified_at is not null as yes from users where id = $1",
    [user.id],
  ))[0].yes;

test("one address can create ten accounts an hour", async () => {
  const address = newAddress();
  const results = await Promise.all(
    Array.from({ length: 12 }, (_, i) => createUser(`crowd${i}`, PASSWORD, address)),
  );
  assert.equal(results.filter((result) => result.ok).length, 10);
  for (const result of results) if (!result.ok) assert.match(result.error, /Too many/);
  assert.ok((await createUser("elsewhere", PASSWORD, newAddress())).ok);

  await query("update attempts set at = at - interval '1 hour' where key = $1", [address]);
  assert.ok((await createUser("next_hour", PASSWORD, address)).ok);
});

test("one address can try fifty logins in ten minutes, whatever the usernames", async () => {
  const address = newAddress();
  await query("insert into attempts (kind, key) select 'login-address', $1 from generate_series(1, 49)", [
    address,
  ]);
  const wrong = await checkLogin("nobody1", PASSWORD, address);
  assert.ok(!wrong.ok && /Wrong/.test(wrong.error));
  const blocked = await checkLogin("nobody2", PASSWORD, address);
  assert.ok(!blocked.ok && /network/.test(blocked.error));
});

test("wrong guesses from elsewhere don't lock a player out", async () => {
  const user = await newPlayer({ hash: await hashPassword(PASSWORD) });
  const attacker = newAddress();
  for (let i = 0; i < 11; i++) await checkLogin(user.username, "wrong guess", attacker);
  const blocked = await checkLogin(user.username, PASSWORD, attacker);
  assert.ok(!blocked.ok && /Too many/.test(blocked.error));
  assert.ok((await checkLogin(user.username, PASSWORD, newAddress())).ok);
});

test("guessing one account from many addresses stops at a hundred an hour", async () => {
  const user = await newPlayer({ hash: await hashPassword(PASSWORD) });
  await query("insert into attempts (kind, key) select 'login-name', $1 from generate_series(1, 100)", [
    user.username,
  ]);
  const blocked = await checkLogin(user.username, PASSWORD, newAddress());
  assert.ok(!blocked.ok && /Too many/.test(blocked.error));
});

test("an email field takes one plain address and nothing else", () => {
  for (const good of ["a@b.co", "first.last+tag@mail.example.com", "o'neil@example.org"]) {
    assert.ok(isEmail(good), good);
  }
  for (const bad of [
    "",
    "a",
    "a@b",
    "a@b.",
    "a b@c.de",
    "a@b.co,c@d.ef",
    "a@b.co\nBcc: c@d.ef",
    "Name <a@b.co>",
    "a@b@c.de",
    `${"a".repeat(250)}@b.co`,
  ]) {
    assert.ok(!isEmail(bad), JSON.stringify(bad));
  }
});

test("three emails an hour to one mailbox, twenty from one visitor", async () => {
  for (let i = 0; i < 3; i++) assert.ok(await mayMail("flood@example.com", newAddress()));
  assert.equal(await mayMail("FLOOD@example.com", newAddress()), false);

  const address = newAddress();
  for (let i = 0; i < 20; i++) assert.ok(await mayMail(`many${i}@example.com`, address));
  assert.equal(await mayMail("many20@example.com", address), false);
});

test("a confirmation link works once, and only a hash of it is stored", async () => {
  const user = await newPlayer();
  assert.equal(await isVerified(user), false);
  const mail = await startVerification(user.id, "one@example.com");
  assert.equal(mail?.to, "one@example.com");
  const token = tokenIn(mail);
  const stored = await query("select * from email_tokens where user_id = $1", [user.id]);
  assert.ok(stored.length === 1 && !JSON.stringify(stored).includes(token));

  // Looking at the page doesn't use it up.
  assert.equal(await whoseLink(token, "verify"), user.username);
  assert.equal(await confirmEmail(token), "confirmed");
  assert.equal(await isVerified(user), true);
  assert.equal(await confirmEmail(token), "invalid");
  assert.equal(await startVerification(user.id, "other@example.com"), null);
});

test("old, replaced and made-up links don't work", async () => {
  const user = await newPlayer();
  const first = tokenIn(await startVerification(user.id, "typo@example.com"));
  const second = tokenIn(await startVerification(user.id, "right@example.com"));
  assert.equal(await confirmEmail(first), "invalid");
  assert.equal(await confirmEmail("made-up"), "invalid");
  await query("update email_tokens set expires_at = now() where user_id = $1", [user.id]);
  assert.equal(await whoseLink(second, "verify"), null);
  assert.equal(await confirmEmail(second), "invalid");
  assert.equal(await isVerified(user), false);
});

test("an address belongs to whoever confirms it first", async () => {
  const [squatter, owner] = [await newPlayer(), await newPlayer()];
  const squatted = tokenIn(await startVerification(squatter.id, "Shared@example.com"));
  const owned = tokenIn(await startVerification(owner.id, "shared@example.com"));
  assert.equal(await confirmEmail(owned), "confirmed");
  assert.equal(await confirmEmail(squatted), "taken");
  assert.equal(await isVerified(squatter), false);
});

test("a reset goes only to a confirmed address, and each link does one job", async () => {
  const unconfirmed = await newPlayer();
  const verify = tokenIn(await startVerification(unconfirmed.id, "unconfirmed@example.com"));
  assert.equal(await startReset("unconfirmed@example.com"), null);
  assert.equal(await startReset("nobody@example.com"), null);
  assert.equal((await resetPassword(verify, NEW_PASSWORD)).ok, false);

  await verifiedPlayer("Reset@example.com");
  const mail = await startReset("reset@EXAMPLE.com");
  assert.equal(mail?.to, "Reset@example.com");
  assert.equal(await confirmEmail(tokenIn(mail)), "invalid");
});

test("a reset changes the password, logs out every device and lifts the login block", async () => {
  const user = await verifiedPlayer("forgetful@example.com", await hashPassword(PASSWORD));
  const bystander = await newPlayer();
  const session = await createSession(user.id);
  const otherSession = await createSession(bystander.id);
  await query("insert into attempts (kind, key) select 'login-name', $1 from generate_series(1, 100)", [
    user.username,
  ]);
  const token = tokenIn(await startReset("forgetful@example.com"));

  const short = await resetPassword(token, "short");
  assert.ok(!short.ok && /password/.test(short.error));
  const results = await Promise.all([1, 2, 3].map(() => resetPassword(token, NEW_PASSWORD)));
  assert.equal(results.filter((result) => result.ok).length, 1);

  assert.equal(await getUserByToken(session), null);
  assert.ok(await getUserByToken(otherSession));
  const address = newAddress();
  assert.equal((await checkLogin(user.username, PASSWORD, address)).ok, false);
  assert.ok((await checkLogin(user.username, NEW_PASSWORD, address)).ok);
});

test("a reset link stops working after an hour", async () => {
  await verifiedPlayer("late@example.com");
  const token = tokenIn(await startReset("late@example.com"));
  await query("update email_tokens set expires_at = expires_at - interval '1 hour'");
  assert.equal((await resetPassword(token, NEW_PASSWORD)).ok, false);
});

test("a suspended player is logged out, can't get in, and leaves the leaderboard", async () => {
  const admin = await newPlayer({ admin: true });
  const player = await verifiedPlayer("suspended@example.com", await hashPassword(PASSWORD));
  const session = await createSession(player.id);
  const week = currentWeek();
  await query(
    "insert into solves (user_id, challenge, week, points) values ($1, 'view-source', $2, 50)",
    [player.id, week],
  );
  const listed = async () =>
    (await getLeaderboard(week)).some((row) => row.username === player.username);
  assert.ok(await listed());

  assert.equal(await suspendPlayer(admin.id, player.id), player.username);
  assert.equal(await suspendPlayer(admin.id, player.id), null);
  assert.equal(await getUserByToken(session), null);
  assert.equal(await listed(), false);
  assert.equal(await startReset("suspended@example.com"), null);
  const login = await checkLogin(player.username, PASSWORD, newAddress());
  assert.ok(!login.ok && /suspended/.test(login.error));
  const guess = await checkLogin(player.username, "wrong password", newAddress());
  assert.ok(!guess.ok && /Wrong/.test(guess.error));

  assert.equal(await restorePlayer(admin.id, player.id), player.username);
  assert.ok(await listed());
  assert.ok((await checkLogin(player.username, PASSWORD, newAddress())).ok);
  assert.equal(await getUserByToken(session), null, "old sessions stay ended");
});

test("deleting needs the exact username, and is logged", async () => {
  const admin = await newPlayer({ admin: true });
  const player = await newPlayer();
  assert.equal(await deletePlayer(admin.id, player.id, ""), null);
  assert.equal(await deletePlayer(admin.id, player.id, player.username.toUpperCase()), null);
  assert.equal(await deletePlayer(admin.id, player.id, player.username), player.username);
  assert.deepEqual(await query("select id from users where id = $1", [player.id]), []);
  const [entry] = await getAdminLog(admin.id);
  assert.deepEqual(
    [entry.admin, entry.action, entry.player],
    [admin.username, "deleted", player.username],
  );
});

test("players and suspended admins can't use the admin functions", async () => {
  const victim = await newPlayer();
  const suspended = await newPlayer({ admin: true });
  await query("update users set suspended_at = now() where id = $1", [suspended.id]);
  for (const { id } of [await newPlayer(), suspended]) {
    assert.equal(await suspendPlayer(id, victim.id), null);
    assert.equal(await restorePlayer(id, suspended.id), null);
    assert.equal(await deletePlayer(id, victim.id, victim.username), null);
    assert.deepEqual(await listPlayers(id, "", 0, currentWeek()), { players: [], more: false });
    assert.equal(await getStats(id, currentWeek()), null);
    assert.deepEqual(await getAdminLog(id), []);
  }
  const admin = await newPlayer({ admin: true });
  assert.equal(await suspendPlayer(admin.id, admin.id), null, "admins can't be changed");
});

test("the player list finds names and emails, literally, a page at a time", async () => {
  const admin = await newPlayer({ admin: true });
  const player = await newPlayer();
  await startVerification(player.id, "Findable_1@example.com");
  const find = async (search: string, page = 0) => listPlayers(admin.id, search, page, currentWeek());

  assert.deepEqual((await find("findable_1")).players.map((row) => row.id), [player.id]);
  assert.ok((await find(player.username.toUpperCase())).players.some((row) => row.id === player.id));
  assert.deepEqual((await find("%")).players, []);

  await query(
    "insert into users (username, password_hash) select 'bulk' || n, 'unused' from generate_series(1, 60) n",
  );
  const [first, second] = [await find("bulk"), await find("bulk", 1)];
  assert.deepEqual([first.players.length, first.more], [50, true]);
  assert.deepEqual([second.players.length, second.more], [10, false]);
});
