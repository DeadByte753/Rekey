import { randomBytes } from "node:crypto";
import { forgetAttempt, query, takeAttempt } from "./db.ts";
import { hashPassword, isPasswordLength, PASSWORD_RULE, verifyPassword } from "./passwords.ts";
import { hashToken, newToken } from "./tokens.ts";
import type { User } from "./types.ts";

export type AccountResult = { ok: true; user: User } | { ok: false; error: string };

export const SESSION_SECONDS = 30 * 24 * 60 * 60;

const USERNAME = /^[A-Za-z0-9_-]{3,20}$/;

// Whole classrooms share one address, so the limits per address are roomy.
const SIGNUPS_PER_ADDRESS = 10;
const SIGNUP_WINDOW_SECONDS = 60 * 60;
const LOGINS_PER_ADDRESS = 50;
const LOGIN_WINDOW_SECONDS = 10 * 60;
// Failures for one username from one address. Counting them together would let
// anyone lock a player out by guessing wrong on purpose.
const MAX_FAILED_LOGINS = 10;
const FAILED_LOGIN_WINDOW_SECONDS = 5 * 60;
// Failures for one username from everywhere, against guessing from many addresses.
const MAX_FAILED_ANYWHERE = 100;
const FAILED_ANYWHERE_WINDOW_SECONDS = 60 * 60;

/** The columns of a User, for "select" and "returning" on the users table. */
export const USER_COLUMNS = `id, username, email_verified_at is not null as verified, is_admin as "isAdmin"`;

const BAD_LOGIN: AccountResult = {
  ok: false,
  error: "Wrong username or password. Check both and try again.",
};

export async function createUser(
  username: string,
  password: string,
  address: string,
): Promise<AccountResult> {
  if (!USERNAME.test(username)) {
    return {
      ok: false,
      error: "Choose a username of 3 to 20 characters, using only letters, numbers, _ and -.",
    };
  }
  if (!isPasswordLength(password)) {
    return { ok: false, error: PASSWORD_RULE };
  }
  // Before hashing, which is slow on purpose.
  if (!(await takeAttempt("signup", address, SIGNUPS_PER_ADDRESS, SIGNUP_WINDOW_SECONDS))) {
    return {
      ok: false,
      error: "Too many new accounts from your network. Wait an hour, then try again.",
    };
  }
  const passwordHash = await hashPassword(password);
  try {
    const [user] = await query<User>(
      `insert into users (username, password_hash) values ($1, $2) returning ${USER_COLUMNS}`,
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

export async function checkLogin(
  username: string,
  password: string,
  address: string,
): Promise<AccountResult> {
  // No account can match these, so answering early reveals nothing.
  if (!USERNAME.test(username) || !isPasswordLength(password)) return BAD_LOGIN;

  // Counted before checking, so parallel guesses can't slip past the limits.
  if (!(await takeAttempt("login-address", address, LOGINS_PER_ADDRESS, LOGIN_WINDOW_SECONDS))) {
    return {
      ok: false,
      error: "Too many logins from your network. Wait 10 minutes, then try again.",
    };
  }
  const name = username.toLowerCase();
  const here = await takeAttempt(
    "login",
    `${name} ${address}`,
    MAX_FAILED_LOGINS,
    FAILED_LOGIN_WINDOW_SECONDS,
  );
  const anywhere =
    here &&
    (await takeAttempt("login-name", name, MAX_FAILED_ANYWHERE, FAILED_ANYWHERE_WINDOW_SECONDS));
  if (!anywhere) {
    return {
      ok: false,
      error:
        "Too many failed logins for this username. Wait 5 minutes and try again, or reset your password.",
    };
  }

  dummyHash ??= hashPassword(randomBytes(16).toString("hex"));
  const dummy = await dummyHash;
  const [found] = await query<User & { password_hash: string; suspended: boolean }>(
    `select ${USER_COLUMNS}, password_hash, suspended_at is not null as suspended
     from users where lower(username) = lower($1)`,
    [username],
  );
  const matches = await verifyPassword(password, found?.password_hash ?? dummy);
  if (!found || !matches) return BAD_LOGIN;

  await Promise.all([forgetAttempt(here), forgetAttempt(anywhere)]); // only failures count
  const { password_hash: _, suspended, ...user } = found;
  // Said only to someone who knows the password.
  if (suspended) return { ok: false, error: "This account is suspended." };
  return { ok: true, user };
}

/** Returns the token for the cookie. Only its hash is stored. */
export async function createSession(userId: string): Promise<string> {
  await query(
    `delete from sessions where token_hash in (
       select token_hash from sessions where expires_at <= now()
       limit 1000 for update skip locked)`,
  );
  const token = newToken();
  await query(
    `insert into sessions (token_hash, user_id, expires_at)
     values ($1, $2, now() + make_interval(secs => $3))`,
    [hashToken(token), userId, SESSION_SECONDS],
  );
  return token;
}

export async function getUserByToken(token: string): Promise<User | null> {
  const [user] = await query<User>(
    `select ${USER_COLUMNS} from users
     where suspended_at is null and id = (
       select user_id from sessions where token_hash = $1 and expires_at > now())`,
    [hashToken(token)],
  );
  return user ?? null;
}

export async function deleteSession(token: string): Promise<void> {
  await query("delete from sessions where token_hash = $1", [hashToken(token)]);
}
