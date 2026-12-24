import { createHash, randomBytes } from "node:crypto";
import { forgetAttempt, query, takeAttempt } from "./db.ts";
import { hashPassword, verifyPassword } from "./passwords.ts";
import type { User } from "./types.ts";

export type AccountResult = { ok: true; user: User } | { ok: false; error: string };

export const SESSION_SECONDS = 30 * 24 * 60 * 60;

const USERNAME = /^[A-Za-z0-9_-]{3,20}$/;
const MAX_FAILED_LOGINS = 10;
const FAILED_LOGIN_WINDOW_SECONDS = 5 * 60;
const BAD_LOGIN: AccountResult = {
  ok: false,
  error: "Wrong username or password. Check both and try again.",
};

const isPasswordLength = (password: string) => password.length >= 8 && password.length <= 128;

export async function createUser(username: string, password: string): Promise<AccountResult> {
  if (!USERNAME.test(username)) {
    return {
      ok: false,
      error: "Choose a username of 3 to 20 characters, using only letters, numbers, _ and -.",
    };
  }
  if (!isPasswordLength(password)) {
    return { ok: false, error: "Choose a password of 8 to 128 characters." };
  }
  const passwordHash = await hashPassword(password);
  try {
    const [user] = await query<User>(
      "insert into users (username, password_hash) values ($1, $2) returning id, username",
      [username, passwordHash],
    );
    return { ok: true, user };
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "23505") {
      return { ok: false, error: "That username is taken. Choose another one." };
    }
    throw error;
  }
}

// Checked against when the user doesn't exist, so both cases take as long.
let dummyHash: Promise<string> | undefined;

export async function checkLogin(username: string, password: string): Promise<AccountResult> {
  // No account can match these, so answering early reveals nothing.
  if (!USERNAME.test(username) || !isPasswordLength(password)) return BAD_LOGIN;

  // Counted before checking, so parallel guesses can't slip past the limit.
  const attempt = await takeAttempt(
    "login",
    username.toLowerCase(),
    MAX_FAILED_LOGINS,
    FAILED_LOGIN_WINDOW_SECONDS,
  );
  if (!attempt) {
    return {
      ok: false,
      error: "Too many failed logins for this username. Wait 5 minutes, then try again.",
    };
  }

  dummyHash ??= hashPassword(randomBytes(16).toString("hex"));
  const dummy = await dummyHash;
  const [found] = await query<User & { password_hash: string }>(
    "select id, username, password_hash from users where lower(username) = lower($1)",
    [username],
  );
  const matches = await verifyPassword(password, found?.password_hash ?? dummy);
  if (!found || !matches) return BAD_LOGIN;

  await forgetAttempt(attempt); // only failures count
  return { ok: true, user: { id: found.id, username: found.username } };
}

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Returns the token for the cookie. Only its hash is stored. */
export async function createSession(userId: string): Promise<string> {
  await query(
    `delete from sessions where token_hash in (
       select token_hash from sessions where expires_at <= now()
       limit 1000 for update skip locked)`,
  );
  const token = randomBytes(32).toString("base64url");
  await query(
    `insert into sessions (token_hash, user_id, expires_at)
     values ($1, $2, now() + make_interval(secs => $3))`,
    [hashToken(token), userId, SESSION_SECONDS],
  );
  return token;
}

export async function getUserByToken(token: string): Promise<User | null> {
  const [user] = await query<User>(
    `select u.id, u.username
     from sessions s join users u on u.id = s.user_id
     where s.token_hash = $1 and s.expires_at > now()`,
    [hashToken(token)],
  );
  return user ?? null;
}

export async function deleteSession(token: string): Promise<void> {
  await query("delete from sessions where token_hash = $1", [hashToken(token)]);
}
