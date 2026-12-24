"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { checkLogin, createUser } from "../lib/accounts.ts";
import { deletePlayer, restorePlayer, suspendPlayer } from "../lib/admin.ts";
import { endSession, getClientAddress, getCurrentUser, startSession } from "../lib/auth.ts";
import {
  confirmEmail,
  isEmail,
  mayMail,
  resetPassword,
  startReset,
  startVerification,
} from "../lib/email-links.ts";
import { submitFlag } from "../lib/game.ts";
import { sendMail } from "../lib/mail.ts";
import type { FormState, Mail, SubmitResult } from "../lib/types.ts";

// Every export here is a public endpoint: anyone can call it with anything.

const BAD_EMAIL = "Enter an email address, like name@example.com.";
const TOO_MANY_MAILS = "Too many emails were asked for. Wait an hour, then try again.";

/** A field can be missing or a file, whatever the form on the page looks like. */
function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

/**
 * Makes and sends an email once the response is on its way. The visitor can't
 * tell from the time taken whether there was anything to send.
 */
function mailLater(make: () => Promise<Mail | null>) {
  after(async () => {
    try {
      const mail = await make();
      if (mail) await sendMail(mail);
    } catch (error) {
      console.error("Could not send an email:", error);
    }
  });
}

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const username = text(formData, "username").trim();
  const email = text(formData, "email").trim();
  if (!isEmail(email)) return { error: BAD_EMAIL, username, email };

  const address = await getClientAddress();
  const result = await createUser(username, text(formData, "password"), address);
  if (!result.ok) return { error: result.error, username, email };
  const { id } = result.user;
  // Saved before the redirect, because the next page shows the address.
  const mail = await startVerification(id, email);
  mailLater(async () => ((await mayMail(email, address)) ? mail : null));
  await startSession(id);
  redirect("/verify");
}

export async function logIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const username = text(formData, "username").trim();
  const result = await checkLogin(username, text(formData, "password"), await getClientAddress());
  if (!result.ok) return { error: result.error, username };
  await startSession(result.user.id);
  redirect("/");
}

export async function logOut(): Promise<void> {
  await endSession();
  redirect("/");
}

/** Sends the confirmation again, to a corrected address if need be. */
export async function sendVerification(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.verified) redirect("/");
  const email = text(formData, "email").trim();
  if (!isEmail(email)) return { error: BAD_EMAIL, email };
  if (!(await mayMail(email, await getClientAddress()))) return { error: TOO_MANY_MAILS, email };
  mailLater(() => startVerification(user.id, email));
  return { done: `We sent a link to ${email}. It works for 24 hours.`, email };
}

export async function verifyEmail(token: string, _prev: FormState): Promise<FormState> {
  const result = typeof token === "string" ? await confirmEmail(token) : "invalid";
  if (result === "taken") {
    return { error: "Another account already uses this address. Log in to that one instead." };
  }
  if (result === "invalid") {
    return { error: "This link has expired or was already used. Log in to get a new one." };
  }
  revalidatePath("/", "layout");
  return { done: "Your email is confirmed. You can submit flags now." };
}

export async function forgotPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = text(formData, "email").trim();
  if (!isEmail(email)) return { error: BAD_EMAIL, email };
  if (!(await mayMail(email, await getClientAddress()))) return { error: TOO_MANY_MAILS, email };
  mailLater(() => startReset(email));
  // The same words either way, so this page doesn't reveal who has an account.
  return {
    done: `If an account has confirmed ${email}, a link to choose a new password is on its way.`,
    email,
  };
}

export async function choosePassword(
  token: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  if (typeof token !== "string") return {};
  const result = await resetPassword(token, text(formData, "password"));
  if (!result.ok) return { error: result.error };
  mailLater(async () => result.mail);
  await endSession();
  return { done: "Your password is changed. Log in with the new one." };
}

export async function submitFlagAction(
  slug: string,
  _prev: SubmitResult | null,
  formData: FormData,
): Promise<SubmitResult> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.verified) redirect("/verify");
  if (typeof slug !== "string") return { status: "wrong" };

  const result = await submitFlag(user.id, slug, text(formData, "flag"));
  if (result.status === "correct") {
    revalidatePath("/");
    revalidatePath(`/challenges/${slug}`);
    revalidatePath("/leaderboard");
  }
  return result;
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** The buttons on the admin page. lib/admin.ts checks the admin again. */
export async function changePlayerAction(
  playerId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user?.isAdmin || typeof playerId !== "string" || !UUID.test(playerId)) {
    return { error: "You can't do that." };
  }
  let changed: string | null = null;
  switch (text(formData, "change")) {
    case "suspend":
      changed = await suspendPlayer(user.id, playerId);
      break;
    case "restore":
      changed = await restorePlayer(user.id, playerId);
      break;
    case "delete":
      changed = await deletePlayer(user.id, playerId, text(formData, "typed").trim());
      if (!changed) return { error: "Type the username exactly to delete this account." };
      break;
  }
  revalidatePath("/admin");
  return changed ? {} : { error: "Nothing changed. Reload the page and try again." };
}
