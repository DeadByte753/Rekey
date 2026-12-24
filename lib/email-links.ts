import { query, takeAttempt } from "./db.ts";
import { siteUrl } from "./mail.ts";
import { hashPassword, isPasswordLength, PASSWORD_RULE } from "./passwords.ts";
import { hashToken, newToken } from "./tokens.ts";
import type { Mail } from "./types.ts";

type Purpose = "verify" | "reset";

const LIFETIME_SECONDS: Record<Purpose, number> = { verify: 24 * 60 * 60, reset: 60 * 60 };
const MAILS_PER_ADDRESS = 20; // visitor's network address, per hour
const MAILS_PER_MAILBOX = 3; // per hour, so nobody can flood someone's inbox
const HOUR = 60 * 60;

/** One plain address. No spaces, commas or brackets, which could add recipients. */
export function isEmail(text: string): boolean {
  return text.length <= 254 && /^[^\s@,;:<>()[\]\\"]+@[^\s@,;:<>()[\]\\"]+\.[^\s@,;:<>()[\]\\".]+$/.test(text);
}

/** Whether one more email may go out. Says nothing about who has an account. */
export async function mayMail(email: string, address: string): Promise<boolean> {
  return (
    (await takeAttempt("mail-from", address, MAILS_PER_ADDRESS, HOUR)) !== null &&
    (await takeAttempt("mail-to", email.toLowerCase(), MAILS_PER_MAILBOX, HOUR)) !== null
  );
}

/** Replaces the player's earlier links for the same purpose. */
async function createLink(userId: string, purpose: Purpose, email: string): Promise<string> {
  const token = newToken();
  await query(
    `with old as (
       delete from email_tokens
       where (user_id = $2 and purpose = $3) or expires_at <= now())
     insert into email_tokens (token_hash, user_id, purpose, email, expires_at)
     values ($1, $2, $3, $4, now() + make_interval(secs => $5))`,
    [hashToken(token), userId, purpose, email, LIFETIME_SECONDS[purpose]],
  );
  return siteUrl(`/${purpose}?token=${token}`);
}

/** Whose link this is, or null if it is wrong, used or too old. Doesn't use it up. */
export async function whoseLink(token: string, purpose: Purpose): Promise<string | null> {
  const [row] = await query<{ username: string }>(
    `select u.username from email_tokens t join users u on u.id = t.user_id
     where t.token_hash = $1 and t.purpose = $2 and t.expires_at > now() and u.email = t.email`,
    [hashToken(token), purpose],
  );
  return row?.username ?? null;
}

/** The address on an account, confirmed or not. */
export async function getEmail(userId: string): Promise<string | null> {
  const [row] = await query<{ email: string | null }>("select email from users where id = $1", [
    userId,
  ]);
  return row?.email ?? null;
}

/** Sets the address to confirm and makes the email. Null if one is already confirmed. */
export async function startVerification(userId: string, email: string): Promise<Mail | null> {
  const [user] = await query<{ username: string }>(
    `update users set email = $2 where id = $1 and email_verified_at is null returning username`,
    [userId, email],
  );
  if (!user) return null;
  const link = await createLink(userId, "verify", email);
  return {
    to: email,
    subject: "Confirm your email for Rekey",
    text: `Hello ${user.username},

Confirm this address to submit flags and join the leaderboard:

${link}

The link works for 24 hours. If you did not create this Rekey account, ignore this email.`,
  };
}

export async function confirmEmail(token: string): Promise<"confirmed" | "taken" | "invalid"> {
  try {
    const confirmed = await query(
      `with used as (
         delete from email_tokens
         where token_hash = $1 and purpose = 'verify' and expires_at > now()
         returning user_id, email)
       update users u set email_verified_at = now() from used
       where u.id = used.user_id and u.email = used.email and u.email_verified_at is null
       returning u.id`,
      [hashToken(token)],
    );
    return confirmed.length > 0 ? "confirmed" : "invalid";
  } catch (error) {
    // Another account confirmed this address first.
    if (error instanceof Error && "code" in error && error.code === "23505") return "taken";
    throw error;
  }
}

/** The reset email for the account with this confirmed address, if there is one. */
export async function startReset(email: string): Promise<Mail | null> {
  const [user] = await query<{ id: string; username: string; email: string }>(
    `select id, username, email from users
     where lower(email) = lower($1) and email_verified_at is not null and suspended_at is null`,
    [email],
  );
  if (!user) return null;
  const link = await createLink(user.id, "reset", user.email);
  return {
    to: user.email,
    subject: "Reset your Rekey password",
    text: `Hello ${user.username},

Choose a new password here:

${link}

The link works once, for one hour. If you did not ask for this, ignore this email and your
password stays the same.`,
  };
}

export type ResetResult = { ok: true; mail: Mail } | { ok: false; error: string };

/** Sets the password, uses up the link and signs the account out everywhere. */
export async function resetPassword(token: string, password: string): Promise<ResetResult> {
  if (!isPasswordLength(password)) return { ok: false, error: PASSWORD_RULE };
  const bad: ResetResult = {
    ok: false,
    error: "This link has expired or was already used. Ask for a new one.",
  };
  // Checked before hashing, which is slow on purpose.
  if (!(await whoseLink(token, "reset"))) return bad;
  const [user] = await query<{ username: string; email: string }>(
    `with used as (
       delete from email_tokens
       where token_hash = $1 and purpose = 'reset' and expires_at > now()
       returning user_id, email),
     out as (delete from sessions where user_id in (select user_id from used))
     update users u set password_hash = $2 from used
     where u.id = used.user_id and u.email = used.email
     returning u.username, u.email`,
    [hashToken(token), await hashPassword(password)],
  );
  if (!user) return bad;
  // Whoever can read the mailbox is the owner, so failed guesses no longer block them.
  await query(
    `delete from attempts
     where kind in ('login', 'login-name') and split_part(key, ' ', 1) = lower($1)`,
    [user.username],
  );
  return {
    ok: true,
    mail: {
      to: user.email,
      subject: "Your Rekey password was changed",
      text: `Hello ${user.username},

Your password was just changed and every device was logged out.

If this was not you, reset it again: ${siteUrl("/forgot")}`,
    },
  };
}
